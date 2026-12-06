/**
 * Gate runtime state, crossing detection, ops and wear-out.
 * Owner: T1.
 *
 * Pure: no three/window/document/Math.random. Deterministic for the same
 * seed and inputs (jitter comes from the passed rng). No allocations inside
 * the applyGates loops; only event objects are pushed onto `events`.
 */
import {
  DT,
  TEAM,
  UTYPE,
  LANE_HALF_WIDTH,
  MAX_SPAWN_PER_GATE_PASS,
  MAX_GIANTS,
  ADD_RECHARGE,
  GIANT_GATE_DAMAGE,
  WEAR_TIERS,
  EVENTS,
} from '../contracts.js';
import { killUnit, spawnUnit } from './units.js';

/**
 * Build runtime gate objects from level gate definitions.
 *
 * Every gate starts fresh: processed 0, recharge 0, alive true, baseX = x.
 * `sub` gates start with counter = value (they absorb that many units).
 *
 * @param {import('../contracts.js').LevelGate[]} levelGates Gate definitions.
 * @returns {import('../contracts.js').Gate[]} Runtime gates.
 */
export function createGates(levelGates) {
  const defs = levelGates || [];
  // Sorted by z (ties by id) so applyGates meets gates front to back: a unit
  // that crosses two gates in one step is handled in the order it reached them.
  const sorted = defs.slice().sort((a, b) => a.z - b.z || a.id - b.id);
  return sorted.map((g) => ({
    id: g.id,
    x: g.x,
    baseX: g.x,
    z: g.z,
    width: g.width,
    op: g.op,
    value: g.value,
    move: g.move,
    uses: g.uses,
    processed: 0,
    recharge: 0,
    counter: g.op === 'sub' ? g.value : 0,
    alive: true,
  }));
}

/**
 * Move oscillating gates: x = baseX + amp * sin(time * speed).
 * Dead gates hold their last x. Recharge timers are untouched here.
 *
 * @param {import('../contracts.js').Gate[]} gates Runtime gates.
 * @param {number} time Sim time in seconds.
 */
export function updateGates(gates, time) {
  for (let i = 0; i < gates.length; i++) {
    const g = gates[i];
    if (g.alive && g.move) {
      g.x = g.baseX + g.move.amp * Math.sin(time * g.move.speed);
    }
  }
}

/**
 * Clamp x into the lane.
 *
 * @param {number} x World x.
 * @returns {number} Clamped x.
 */
function clampX(x) {
  if (x < -LANE_HALF_WIDTH) return -LANE_HALF_WIDTH;
  if (x > LANE_HALF_WIDTH) return LANE_HALF_WIDTH;
  return x;
}

/**
 * Wear-out: one processed crossing. After `uses` processed crossings the
 * gate steps to the next WEAR_TIERS value, or dies if the current value is
 * the last tier, unknown, or the op has no tiers. Emits `gateWorn`
 * (newValue 0 when dead).
 *
 * @param {import('../contracts.js').Gate} g Gate (mutated).
 * @param {import('../contracts.js').SimEvent[]} events Queue to append to.
 */
function wearStep(g, events) {
  g.processed += 1;
  if (g.processed < g.uses) return;
  g.processed = 0;
  const tiers = WEAR_TIERS[g.op];
  const idx = tiers.indexOf(g.value);
  const next = idx >= 0 ? tiers[idx + 1] : undefined;
  if (next === undefined) {
    g.alive = false;
    g.value = 0;
    events.push({ type: EVENTS.GATE_WORN, gateId: g.id, newValue: 0 });
  } else {
    g.value = next;
    events.push({ type: EVENTS.GATE_WORN, gateId: g.id, newValue: next });
  }
}

/**
 * Count live giants (both teams) currently in the store, including clones
 * spawned earlier this step. No allocations.
 *
 * @param {import('../contracts.js').Units} u Store.
 * @returns {number} Live giant count.
 */
function countGiants(u) {
  let n = 0;
  for (let i = 0; i < u.count; i++) {
    if (u.type[i] === UTYPE.GIANT && u.hp[i] > 0) n++;
  }
  return n;
}

/**
 * Spawn clones just past the gate, jittered ±0.3 in x (rng), inheriting the
 * crossing unit's mask (bit already set) so clones never re-trigger.
 *
 * @param {import('../contracts.js').Units} units Store.
 * @param {import('../contracts.js').Gate} g Gate crossed.
 * @param {number} i Slot of the crossing unit.
 * @param {number} cap Maximum clones to spawn this pass.
 * @param {{ range(min: number, max: number): number }} rng Seeded stream.
 * @returns {number} Clones actually spawned.
 */
function spawnClones(units, g, i, cap, rng) {
  const mask = units.gateMask[i];
  const team = units.team[i];
  const type = units.type[i];
  const ux = units.x[i];
  let spawned = 0;
  for (let c = 0; c < cap; c++) {
    const cx = clampX(ux + rng.range(-0.3, 0.3));
    const cz = g.z + rng.range(0.05, 0.3);
    const slot = spawnUnit(units, team, type, cx, cz, mask);
    if (slot < 0) break; // store full
    spawned++;
  }
  return spawned;
}

/**
 * Damage a giant at a red gate: 10 damage instead of death. Killed giants go
 * through killUnit so compaction removes them.
 *
 * @param {import('../contracts.js').Units} units Store.
 * @param {number} i Slot of the giant.
 */
function hurtGiant(units, i) {
  units.hp[i] -= GIANT_GATE_DAMAGE;
  if (units.hp[i] <= 0) killUnit(units, i);
}

/**
 * Detect gate crossings and apply ops (spawn/kill clones, wear-out, events).
 *
 * Called once per sim step after units moved (prevZ = z before the step).
 * Only units alive at the start of this call are considered, so clones
 * spawned this step can never re-trigger. The gate mask bit is set before
 * the op runs, whatever the op does. Enemy units ignore gates.
 *
 * @param {import('../contracts.js').Units} units Unit store.
 * @param {import('../contracts.js').Gate[]} gates Runtime gates.
 * @param {{ range(min: number, max: number): number }} rng Seeded random stream.
 * @param {import('../contracts.js').SimEvent[]} events Queue to append to.
 */
export function applyGates(units, gates, rng, events) {
  // Tick add-gate recharge timers down once per sim step, floor 0.
  for (let i = 0; i < gates.length; i++) {
    const g = gates[i];
    if (g.recharge > 0) {
      g.recharge -= DT;
      if (g.recharge < 0) g.recharge = 0;
    }
  }

  const n = units.count; // snapshot: clones spawned this step are skipped
  for (let i = 0; i < n; i++) {
    if (units.hp[i] <= 0) continue;
    if (units.team[i] !== TEAM.PLAYER) continue;

    for (let k = 0; k < gates.length; k++) {
      const g = gates[k];
      if (!g.alive) continue;
      const bit = (1 << g.id) >>> 0; // correct for id 31
      if ((units.gateMask[i] & bit) !== 0) continue;
      if (units.prevZ[i] >= g.z) continue;
      if (g.z > units.z[i]) continue;
      if (Math.abs(units.x[i] - g.x) > g.width / 2) continue;

      // The unit crossed gate g: mark it first, whatever the op does.
      units.gateMask[i] = (units.gateMask[i] | bit) >>> 0;

      const isGiant = units.type[i] === UTYPE.GIANT;

      if (g.op === 'add' && isGiant) {
        // Giants pass add gates unchanged: no trigger, no recharge, no wear.
        continue;
      }

      if (g.op === 'mul') {
        let cap = g.value - 1;
        if (cap > MAX_SPAWN_PER_GATE_PASS) cap = MAX_SPAWN_PER_GATE_PASS;
        if (isGiant) {
          const room = MAX_GIANTS - countGiants(units);
          if (cap > room) cap = room;
        }
        const spawned = spawnClones(units, g, i, cap, rng);
        if (spawned > 0) {
          events.push({
            type: EVENTS.GATE_PASSED,
            gateId: g.id,
            x: g.x,
            z: g.z,
            delta: spawned,
          });
        }
      } else if (g.op === 'add') {
        if (g.recharge <= 1e-9) {
          // Triggered: spawn n clones and start the recharge.
          const cap = Math.min(g.value, MAX_SPAWN_PER_GATE_PASS);
          const spawned = spawnClones(units, g, i, cap, rng);
          if (spawned > 0) {
            events.push({
              type: EVENTS.GATE_PASSED,
              gateId: g.id,
              x: g.x,
              z: g.z,
              delta: spawned,
            });
          }
          g.recharge = ADD_RECHARGE;
        }
        // Recharging: the unit passes unchanged, no event.
      } else if (g.op === 'sub') {
        if (isGiant) {
          // Giants take 10 damage instead of being absorbed; counter kept.
          hurtGiant(units, i);
        } else {
          killUnit(units, i);
          g.counter -= 1;
          events.push({
            type: EVENTS.GATE_PASSED,
            gateId: g.id,
            x: g.x,
            z: g.z,
            delta: -1,
          });
          if (g.counter <= 0) g.alive = false;
        }
      } else if (g.op === 'div') {
        if (isGiant) {
          // Giants take 10 damage; the counter is untouched.
          hurtGiant(units, i);
        } else {
          g.counter = (g.counter + 1) % g.value;
          if (g.counter !== 1) {
            killUnit(units, i);
            events.push({
              type: EVENTS.GATE_PASSED,
              gateId: g.id,
              x: g.x,
              z: g.z,
              delta: -1,
            });
          }
          // counter === 1: the unit survives, no event.
        }
      }

      // Wear-out only applies to mul/add gates that define `uses`.
      if (g.uses !== undefined && (g.op === 'mul' || g.op === 'add')) {
        wearStep(g, events);
      }

      if (units.hp[i] <= 0) break; // absorbed/killed: no further gates
    }
  }
}