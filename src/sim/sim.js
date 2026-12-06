/**
 * Top-level sim: createSim / stepSim.
 * Owner: T3.
 *
 * Pure logic: no three, window, document or Math.random. All randomness comes
 * from the seeded rng kept on the sim object, so the same level + seed +
 * input sequence always produces the same result.
 *
 * stepSim performs no per-step allocations apart from pushed event objects:
 * scratch buffers (spatial hash, separation bins, wave flags) are created once
 * in createSim and reused. No array/object literals in loops, no closures.
 */
import {
  CANNON_Z,
  CELL_SIZE,
  DT,
  EVENTS,
  FIRE_RATE,
  LANE_HALF_WIDTH,
  LANE_LENGTH,
  MAX_GIANTS,
  MAX_UNITS,
  SURGE_COST,
  TEAM,
  UNIT_STATS,
  UTYPE,
} from '../contracts.js';
import { compactUnits, createUnits, killUnit, spawnUnit } from './units.js';
import { applyGates, createGates, updateGates } from './gates.js';
import { createRng } from './rng.js';
import { createHash, rebuildHash } from './spatialHash.js';
import { resolveCombat } from './combat.js';

// Steps between cannon shots, derived from the frozen rate constants
// (1/60 s steps at 6 shots/s = exactly 10). An integer step counter is used
// instead of a float seconds accumulator so the cadence is exact.
const FIRE_STEPS = Math.round(1 / DT / FIRE_RATE);

// Separation grid: 1.0-wide cells over x in [-LANE_HALF_WIDTH, +LANE_HALF_WIDTH]
// and z in [SEP_Z_MIN, SEP_Z_MIN + SEP_Z_BINS).
const SEP_X_BINS = 12;
const SEP_Z_BINS = 64;
const SEP_Z_MIN = -2;
// Bins denser than this push their units apart in x.
const SEP_CROWD = 4;
const SEP_PUSH = 0.5;
const SEP_PUSH_PER_EXTRA = 0.1;
const SEP_PUSH_MAX = 1.5;

// Shared empty waves list for levels without waves (never mutated).
const NO_WAVES = [];

/**
 * Clamp a number into [lo, hi].
 *
 * @param {number} v Value.
 * @param {number} lo Lower bound.
 * @param {number} hi Upper bound.
 * @returns {number} Clamped value.
 */
function clampNumber(v, lo, hi) {
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

/**
 * Create a sim for a level. Fills every SimState field from the level:
 * units from createUnits(MAX_UNITS), gates from createGates, status
 * 'playing', zeros elsewhere.
 *
 * Besides state/events, the sim object carries: rng (seeded), level, waves,
 * keepSpawn config, the spatial hash, the fire accumulator (step counter
 * plus wasFiring flag), the wave cursor (waveCursor count + waveDone flags),
 * the keep-spawn timer (keepAcc), the surgeAnnounced flag, and the
 * separation scratch bins (sepBins).
 *
 * @param {import('../contracts.js').Level} level Level definition.
 * @param {number} seed RNG seed.
 * @returns {import('../contracts.js').Sim} New sim with an empty event queue.
 */
export function createSim(level, seed) {
  const lvl = level || {};
  const fortHp = lvl.fortHp || 0;
  const keepHp = lvl.keepHp || 0;
  const waves = lvl.waves || NO_WAVES;
  const state = {
    time: 0,
    units: createUnits(MAX_UNITS),
    gates: createGates(lvl.gates || []),
    cannonX: 0,
    fortHp,
    fortHpMax: fortHp,
    keepHp,
    keepHpMax: keepHp,
    surge: 0,
    status: 'playing',
    stats: { fired: 0, peakPlayerCount: 0 },
  };
  return {
    state,
    events: [],
    rng: createRng(seed),
    level: lvl,
    waves,
    keepSpawn: lvl.keepSpawn || null,
    hash: createHash(CELL_SIZE, LANE_HALF_WIDTH, LANE_LENGTH),
    fireAcc: 0,
    wasFiring: false,
    waveDone: new Uint8Array(waves.length),
    waveCursor: 0,
    keepAcc: 0,
    surgeAnnounced: false,
    sepBins: new Uint16Array(SEP_X_BINS * SEP_Z_BINS),
  };
}

/**
 * Fire one player grunt at the cannon. Counts the shot, emits `fired`, and
 * charges the surge meter (emitting `surgeReady` once when it fills).
 *
 * @param {import('../contracts.js').Sim} sim Sim to fire from.
 */
function fireGrunt(sim) {
  const state = sim.state;
  // Spread each grunt around the cannon so the stream is a line, not a
  // single file. The `fired` event still reports the cannon position.
  const spawnX = clampNumber(state.cannonX + sim.rng.range(-0.35, 0.35), -LANE_HALF_WIDTH, LANE_HALF_WIDTH);
  const idx = spawnUnit(state.units, TEAM.PLAYER, UTYPE.GRUNT, spawnX, CANNON_Z);
  if (idx < 0) {
    return;
  }
  state.stats.fired += 1;
  sim.events.push({ type: EVENTS.FIRED, x: state.cannonX, z: CANNON_Z, utype: UTYPE.GRUNT });
  let surge = state.surge + 1;
  if (surge > SURGE_COST) {
    surge = SURGE_COST;
  }
  state.surge = surge;
  if (surge >= SURGE_COST && !sim.surgeAnnounced) {
    sim.surgeAnnounced = true;
    sim.events.push({ type: EVENTS.SURGE_READY });
  }
}

/**
 * Count live giants (both teams) for the MAX_GIANTS surge cap.
 *
 * @param {import('../contracts.js').Units} units Unit store.
 * @returns {number} Live giant count.
 */
function countLiveGiants(units) {
  let giants = 0;
  for (let i = 0; i < units.count; i++) {
    if (units.type[i] === UTYPE.GIANT && units.hp[i] > 0) {
      giants++;
    }
  }
  return giants;
}

/**
 * Spawn every wave whose time has come and that has not spawned yet.
 *
 * @param {import('../contracts.js').Sim} sim Sim to spawn waves into.
 */
function spawnWaves(sim) {
  if (sim.waveCursor >= sim.waves.length) {
    return;
  }
  const state = sim.state;
  const units = state.units;
  const rng = sim.rng;
  for (let w = 0; w < sim.waves.length; w++) {
    if (sim.waveDone[w] !== 0) {
      continue;
    }
    const wave = sim.waves[w];
    if (wave.t > state.time) {
      continue;
    }
    sim.waveDone[w] = 1;
    sim.waveCursor += 1;
    const type = UTYPE[wave.type];
    const spread = wave.spread;
    const cx = wave.x;
    for (let k = 0; k < wave.count; k++) {
      const x = clampNumber(cx + rng.range(-spread, spread), -LANE_HALF_WIDTH, LANE_HALF_WIDTH);
      const z = LANE_LENGTH - 1 - rng.range(0, 2);
      spawnUnit(units, TEAM.ENEMY, type, x, z);
    }
  }
}

/**
 * Trickle-spawn the keep's own units every `every` seconds.
 *
 * @param {import('../contracts.js').Sim} sim Sim to spawn keep units into.
 */
function updateKeepSpawn(sim) {
  const ks = sim.keepSpawn;
  if (ks === null || ks === undefined) {
    return;
  }
  if (!(ks.every > 0)) {
    return;
  }
  sim.keepAcc += DT;
  while (sim.keepAcc >= ks.every) {
    sim.keepAcc -= ks.every;
    const type = UTYPE[ks.type];
    for (let k = 0; k < ks.count; k++) {
      const x = sim.rng.range(-2, 2);
      const z = LANE_LENGTH - 1 - sim.rng.range(0, 2);
      spawnUnit(sim.state.units, TEAM.ENEMY, type, x, z);
    }
  }
}

/**
 * Move every live unit: record prevZ, then players walk +z and enemies -z.
 *
 * @param {import('../contracts.js').Units} units Unit store.
 */
function moveUnits(units) {
  const n = units.count;
  const zs = units.z;
  const prevZ = units.prevZ;
  const types = units.type;
  const teams = units.team;
  for (let i = 0; i < n; i++) {
    const z = zs[i];
    prevZ[i] = z;
    const speed = UNIT_STATS[types[i]].speed;
    if (teams[i] === TEAM.PLAYER) {
      zs[i] = z + speed * DT;
    } else {
      zs[i] = z - speed * DT;
    }
  }
}

/**
 * Cheap deterministic separation nudge in x only: count units per grid cell
 * into the reused sepBins, then push units in crowded cells away from the
 * cell center. Clamps x to the lane.
 *
 * @param {import('../contracts.js').Sim} sim Sim holding the scratch bins.
 */
function separateUnits(sim) {
  const units = sim.state.units;
  const n = units.count;
  if (n === 0) {
    return;
  }
  const bins = sim.sepBins;
  bins.fill(0);
  const xs = units.x;
  const zs = units.z;
  const ids = units.id;
  for (let i = 0; i < n; i++) {
    let bx = ((xs[i] + LANE_HALF_WIDTH) | 0);
    if (bx < 0) {
      bx = 0;
    } else if (bx >= SEP_X_BINS) {
      bx = SEP_X_BINS - 1;
    }
    let bz = ((zs[i] - SEP_Z_MIN) | 0);
    if (bz < 0) {
      bz = 0;
    } else if (bz >= SEP_Z_BINS) {
      bz = SEP_Z_BINS - 1;
    }
    bins[bz * SEP_X_BINS + bx] += 1;
  }
  for (let i = 0; i < n; i++) {
    let bx = ((xs[i] + LANE_HALF_WIDTH) | 0);
    if (bx < 0) {
      bx = 0;
    } else if (bx >= SEP_X_BINS) {
      bx = SEP_X_BINS - 1;
    }
    let bz = ((zs[i] - SEP_Z_MIN) | 0);
    if (bz < 0) {
      bz = 0;
    } else if (bz >= SEP_Z_BINS) {
      bz = SEP_Z_BINS - 1;
    }
    const crowded = bins[bz * SEP_X_BINS + bx];
    if (crowded > SEP_CROWD) {
      const centerX = bx - (LANE_HALF_WIDTH - 0.5);
      let dir;
      if (xs[i] > centerX) {
        dir = 1;
      } else if (xs[i] < centerX) {
        dir = -1;
      } else {
        dir = (ids[i] & 1) === 0 ? 1 : -1;
      }
      let push = SEP_PUSH + SEP_PUSH_PER_EXTRA * (crowded - SEP_CROWD);
      if (push > SEP_PUSH_MAX) {
        push = SEP_PUSH_MAX;
      }
      xs[i] = clampNumber(xs[i] + dir * push * DT, -LANE_HALF_WIDTH, LANE_HALF_WIDTH);
    }
  }
}

/**
 * Units reaching a base deal their hp as damage, emit the hit event, and die.
 *
 * @param {import('../contracts.js').SimState} state Sim state.
 * @param {import('../contracts.js').SimEvent[]} events Event queue.
 */
function resolveBaseHits(state, events) {
  const units = state.units;
  const n = units.count;
  for (let i = 0; i < n; i++) {
    const hp = units.hp[i];
    if (hp <= 0) {
      continue;
    }
    if (units.team[i] === TEAM.PLAYER) {
      if (units.z[i] >= LANE_LENGTH) {
        let keepHp = state.keepHp - hp;
        if (keepHp < 0) {
          keepHp = 0;
        }
        state.keepHp = keepHp;
        events.push({ type: EVENTS.KEEP_HIT, amount: hp, keepHp });
        killUnit(units, i);
      }
    } else if (units.z[i] <= 0) {
      let fortHp = state.fortHp - hp;
      if (fortHp < 0) {
        fortHp = 0;
      }
      state.fortHp = fortHp;
      events.push({ type: EVENTS.FORT_HIT, amount: hp, fortHp });
      killUnit(units, i);
    }
  }
}

/**
 * Track the highest live player-unit count seen so far.
 *
 * @param {import('../contracts.js').SimState} state Sim state.
 */
function updatePeak(state) {
  const units = state.units;
  let players = 0;
  for (let i = 0; i < units.count; i++) {
    if (units.team[i] === TEAM.PLAYER) {
      players++;
    }
  }
  if (players > state.stats.peakPlayerCount) {
    state.stats.peakPlayerCount = players;
  }
}

/**
 * End the level when a base falls. Keep wins over fort on the same step.
 * Stars come from the surviving fort-hp fraction: 3 at >= 0.75, 2 at >= 0.4.
 *
 * @param {import('../contracts.js').SimState} state Sim state.
 * @param {import('../contracts.js').SimEvent[]} events Event queue.
 */
function checkEnd(state, events) {
  if (state.keepHp <= 0) {
    state.status = 'won';
    const ratio = state.fortHp / state.fortHpMax;
    let stars = 1;
    if (ratio >= 0.75) {
      stars = 3;
    } else if (ratio >= 0.4) {
      stars = 2;
    }
    events.push({ type: EVENTS.WON, stars });
  } else if (state.fortHp <= 0) {
    state.status = 'lost';
    events.push({ type: EVENTS.LOST });
  }
}

/**
 * Advance the sim by exactly DT, in PLAN §5/T3 order: time + gates, cannon,
 * fire, surge, waves + keep spawns, movement + separation, gate ops, combat,
 * base hits, compact + peak, win/lose. Pushes events onto sim.events.
 * Does nothing once the level has ended.
 *
 * @param {import('../contracts.js').Sim} sim Sim to advance.
 * @param {import('../contracts.js').InputState} input Input for this step.
 */
export function stepSim(sim, input) {
  const state = sim.state;
  if (state.status !== 'playing') {
    return;
  }

  state.time += DT;
  updateGates(state.gates, state.time);

  let aimX = input.aimX;
  if (aimX !== aimX) {
    aimX = 0;
  }
  state.cannonX = clampNumber(aimX, -(LANE_HALF_WIDTH - 0.5), LANE_HALF_WIDTH - 0.5);

  if (input.firing) {
    if (sim.wasFiring) {
      sim.fireAcc += 1;
      if (sim.fireAcc >= FIRE_STEPS) {
        sim.fireAcc -= FIRE_STEPS;
        fireGrunt(sim);
      }
    } else {
      fireGrunt(sim);
      sim.fireAcc = 0;
    }
    sim.wasFiring = true;
  } else {
    sim.fireAcc = 0;
    sim.wasFiring = false;
  }

  if (input.surge && state.surge >= SURGE_COST && countLiveGiants(state.units) < MAX_GIANTS) {
    const idx = spawnUnit(state.units, TEAM.PLAYER, UTYPE.GIANT, state.cannonX, CANNON_Z);
    if (idx >= 0) {
      state.surge = 0;
      sim.surgeAnnounced = false;
      state.stats.fired += 1;
      sim.events.push({ type: EVENTS.FIRED, x: state.cannonX, z: CANNON_Z, utype: UTYPE.GIANT });
    }
  }

  spawnWaves(sim);
  updateKeepSpawn(sim);

  moveUnits(state.units);
  separateUnits(sim);

  applyGates(state.units, state.gates, sim.rng, sim.events);

  rebuildHash(sim.hash, state.units);
  resolveCombat(state.units, sim.hash, sim.events);

  resolveBaseHits(state, sim.events);

  compactUnits(state.units);
  updatePeak(state);

  checkEnd(state, sim.events);
}
