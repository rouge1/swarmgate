import { describe, expect, it } from 'vitest';
import {
  CELL_SIZE,
  COMBAT_RADIUS,
  EVENTS,
  LANE_HALF_WIDTH,
  LANE_LENGTH,
  MAX_UNITS,
  TEAM,
  UNIT_STATS,
  UTYPE,
} from '../src/contracts.js';
import { resolveCombat } from '../src/sim/combat.js';
import { createHash, rebuildHash } from '../src/sim/spatialHash.js';
import { createUnits, spawnUnit } from '../src/sim/units.js';

/** Build a hash for the lane and rebuild it from the store. */
function rebuild(units) {
  const hash = createHash(CELL_SIZE, LANE_HALF_WIDTH, LANE_LENGTH);
  rebuildHash(hash, units);
  return hash;
}

/** Count units still alive on a team (hp > 0). */
function alive(units, team) {
  let n = 0;
  for (let i = 0; i < units.count; i++) {
    if (units.hp[i] > 0 && units.team[i] === team) n++;
  }
  return n;
}

/**
 * Spawn 1500 player + 1500 enemy grunts spread over the whole lane in loose
 * contact pairs, so a full MAX_UNITS store exercises the heavy path.
 */
function spawnBattlefield(units) {
  const cols = 30; // x spacing 0.4 across the 12 m lane width
  const rowStep = 1.16; // 50 rows spanning z in [0.2, 57]
  for (let i = 0; i < 1500; i++) {
    const cx = (i % cols) * 0.4 - LANE_HALF_WIDTH + 0.2;
    const cz = Math.floor(i / cols) * rowStep + 0.2;
    spawnUnit(units, TEAM.PLAYER, UTYPE.GRUNT, cx, cz);
    // Enemy just within contact reach of its player counterpart.
    spawnUnit(units, TEAM.ENEMY, UTYPE.GRUNT, cx + 0.2, cz + 0.3);
  }
}

describe('combat', () => {
  it('10v10 grunts in contact wipe each other out', () => {
    const units = createUnits(20);
    for (let i = 0; i < 10; i++) {
      spawnUnit(units, TEAM.PLAYER, UTYPE.GRUNT, i * 0.05, 0);
      spawnUnit(units, TEAM.ENEMY, UTYPE.GRUNT, i * 0.05, 0);
    }
    const events = [];
    resolveCombat(units, rebuild(units), events);
    expect(alive(units, TEAM.PLAYER)).toBe(0);
    expect(alive(units, TEAM.ENEMY)).toBe(0);
  });

  it('a 40 hp giant survives 25 grunt fights at 15 hp', () => {
    const units = createUnits(26);
    const giant = spawnUnit(units, TEAM.PLAYER, UTYPE.GIANT, 0, 0);
    for (let i = 0; i < 25; i++) {
      spawnUnit(units, TEAM.ENEMY, UTYPE.GRUNT, 0, 0);
    }
    const events = [];
    resolveCombat(units, rebuild(units), events);

    expect(units.hp[giant]).toBeCloseTo(UNIT_STATS[UTYPE.GIANT].hp - 25);
    expect(alive(units, TEAM.PLAYER)).toBe(1);
    expect(alive(units, TEAM.ENEMY)).toBe(0);
    // 25 fights, but clash events cap at 20 per call.
    expect(events.length).toBe(20);
  });

  it('out-of-range and same-team pairs do not fight', () => {
    const units = createUnits(6);
    // Far apart: distance 5 > COMBAT_RADIUS + any radii.
    const farPlayer = spawnUnit(units, TEAM.PLAYER, UTYPE.GRUNT, 0, 0);
    spawnUnit(units, TEAM.ENEMY, UTYPE.GRUNT, 5, 0);
    // Same team, in contact.
    const allyA = spawnUnit(units, TEAM.PLAYER, UTYPE.GRUNT, 0.01, 0);
    const allyB = spawnUnit(units, TEAM.PLAYER, UTYPE.GRUNT, -0.01, 0);
    const events = [];
    resolveCombat(units, rebuild(units), events);

    expect(units.hp[farPlayer]).toBe(UNIT_STATS[UTYPE.GRUNT].hp);
    expect(units.hp[allyA]).toBe(UNIT_STATS[UTYPE.GRUNT].hp);
    expect(units.hp[allyB]).toBe(UNIT_STATS[UTYPE.GRUNT].hp);
    expect(events.length).toBe(0);

    // Sanity: exactly at max reach a grunt IS in range of another grunt.
    const reach = COMBAT_RADIUS + UNIT_STATS[UTYPE.GRUNT].radius * 2; // 0.95
    const units2 = createUnits(2);
    spawnUnit(units2, TEAM.PLAYER, UTYPE.GRUNT, 0, 0);
    spawnUnit(units2, TEAM.ENEMY, UTYPE.GRUNT, reach, 0);
    resolveCombat(units2, rebuild(units2), []);
    expect(alive(units2, TEAM.PLAYER)).toBe(0);
    expect(alive(units2, TEAM.ENEMY)).toBe(0);
  });

  it('emits at most 20 clash events per call', () => {
    const units = createUnits(200);
    for (let i = 0; i < 100; i++) {
      spawnUnit(units, TEAM.PLAYER, UTYPE.GRUNT, (i % 10) * 0.01, Math.floor(i / 10));
      spawnUnit(units, TEAM.ENEMY, UTYPE.GRUNT, (i % 10) * 0.01, Math.floor(i / 10));
    }
    const events = [];
    resolveCombat(units, rebuild(units), events);

    expect(events.length).toBe(20); // 100 fights happened, cap applies
    for (const e of events) {
      expect(e.type).toBe(EVENTS.CLASH);
      expect(typeof e.x).toBe('number');
      expect(typeof e.z).toBe('number');
    }
    expect(alive(units, TEAM.PLAYER)).toBe(0);
    expect(alive(units, TEAM.ENEMY)).toBe(0);
  });

  it('is deterministic: identical inputs give identical hp', () => {
    function build() {
      const units = createUnits(60);
      for (let i = 0; i < 30; i++) {
        spawnUnit(units, TEAM.PLAYER, i % 7 === 0 ? UTYPE.GIANT : UTYPE.GRUNT, (i % 5) * 0.1, i * 0.5);
        spawnUnit(units, TEAM.ENEMY, i % 6 === 0 ? UTYPE.GIANT : UTYPE.GRUNT, (i % 5) * 0.1, i * 0.5);
      }
      return units;
    }
    const a = build();
    const b = build();
    resolveCombat(a, rebuild(a), []);
    resolveCombat(b, rebuild(b), []);
    for (let i = 0; i < a.count; i++) {
      expect(a.hp[i]).toBe(b.hp[i]);
    }

    // Repeating the same call on the same state changes nothing further.
    const hpBefore = Array.from(a.hp.subarray(0, a.count));
    resolveCombat(a, rebuild(a), []);
    expect(Array.from(a.hp.subarray(0, a.count))).toEqual(hpBefore);
  });

  it('runs 1000 rebuild + resolve passes on 3000 units', () => {
    // Allocation-free by construction (module-scope scratch buffers); this
    // exercises the full path many times and checks resolve never compacts.
    const units = createUnits(MAX_UNITS);
    const hash = createHash(CELL_SIZE, LANE_HALF_WIDTH, LANE_LENGTH);
    spawnBattlefield(units);
    expect(units.count).toBe(MAX_UNITS);

    const events = [];
    for (let iter = 0; iter < 1000; iter++) {
      // Revive so every pass fights, exercising the heavy path.
      for (let i = 0; i < units.count; i++) {
        units.hp[i] = UNIT_STATS[units.type[i]].hp;
      }
      rebuildHash(hash, units);
      resolveCombat(units, hash, events);
      expect(units.count).toBe(MAX_UNITS); // resolveCombat never compacts
      expect(events.length).toBeLessThanOrEqual(20);
      events.length = 0;
    }
  });

  it('rebuild + resolve of 3000 units averages under 2 ms', () => {
    const units = createUnits(MAX_UNITS);
    const hash = createHash(CELL_SIZE, LANE_HALF_WIDTH, LANE_LENGTH);
    spawnBattlefield(units);

    // Warm up JIT before timing.
    const warmEvents = [];
    for (let iter = 0; iter < 20; iter++) {
      for (let i = 0; i < units.count; i++) units.hp[i] = UNIT_STATS[units.type[i]].hp;
      rebuildHash(hash, units);
      resolveCombat(units, hash, warmEvents);
      warmEvents.length = 0;
    }

    const events = [];
    const t0 = performance.now();
    const calls = 100;
    for (let iter = 0; iter < calls; iter++) {
      for (let i = 0; i < units.count; i++) units.hp[i] = UNIT_STATS[units.type[i]].hp;
      rebuildHash(hash, units);
      resolveCombat(units, hash, events);
      events.length = 0;
    }
    const avgMs = (performance.now() - t0) / calls;
    expect(avgMs).toBeLessThan(2);
  });
});
