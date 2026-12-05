import { describe, expect, it } from 'vitest';
import { TEAM, UNIT_STATS, UTYPE } from '../src/contracts.js';
import { compactUnits, createUnits, killUnit, spawnUnit } from '../src/sim/units.js';

describe('units store', () => {
  it('spawns up to capacity, then returns -1', () => {
    const u = createUnits(4);
    expect(u.count).toBe(0);
    expect(spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, 0, 0)).toBe(0);
    expect(spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, 1, 1)).toBe(1);
    expect(spawnUnit(u, TEAM.ENEMY, UTYPE.GRUNT, -1, 2)).toBe(2);
    expect(spawnUnit(u, TEAM.PLAYER, UTYPE.GIANT, 0, 3)).toBe(3);
    expect(u.count).toBe(4);
    expect(spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, 0, 4)).toBe(-1);
    expect(u.count).toBe(4);
  });

  it('assigns unique, strictly increasing ids', () => {
    const u = createUnits(8);
    const ids = [];
    for (let i = 0; i < 8; i++) {
      spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, i, i);
      ids.push(u.id[i]);
    }
    for (let i = 1; i < ids.length; i++) {
      expect(ids[i]).toBeGreaterThan(ids[i - 1]);
    }
    expect(new Set(ids).size).toBe(ids.length);
    // Ids keep increasing after a compact, never reused.
    killUnit(u, 0);
    compactUnits(u);
    spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, 99, 99);
    expect(u.id[u.count - 1]).toBeGreaterThan(ids[ids.length - 1]);
  });

  it('kill + compact keeps survivor order and count', () => {
    const u = createUnits(8);
    for (let i = 0; i < 5; i++) {
      spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, 10 + i, i);
    }
    killUnit(u, 1);
    killUnit(u, 3);
    compactUnits(u);
    expect(u.count).toBe(3);
    expect(Array.from(u.x.subarray(0, u.count))).toEqual([10, 12, 14]);
    expect(Array.from(u.z.subarray(0, u.count))).toEqual([0, 2, 4]);
  });

  it('compact with nothing dead is a no-op', () => {
    const u = createUnits(4);
    spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, 1, 2);
    spawnUnit(u, TEAM.ENEMY, UTYPE.GIANT, 3, 4);
    const before = {
      x: Array.from(u.x.subarray(0, u.count)),
      hp: Array.from(u.hp.subarray(0, u.count)),
      id: Array.from(u.id.subarray(0, u.count)),
    };
    compactUnits(u);
    expect(u.count).toBe(2);
    expect(Array.from(u.x.subarray(0, u.count))).toEqual(before.x);
    expect(Array.from(u.hp.subarray(0, u.count))).toEqual(before.hp);
    expect(Array.from(u.id.subarray(0, u.count))).toEqual(before.id);
  });

  it('spawned units get the UNIT_STATS hp for their type', () => {
    const u = createUnits(4);
    const g = spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, 0, 0);
    const k = spawnUnit(u, TEAM.ENEMY, UTYPE.GIANT, 0, 0);
    expect(u.hp[g]).toBe(UNIT_STATS[UTYPE.GRUNT].hp);
    expect(u.hp[k]).toBe(UNIT_STATS[UTYPE.GIANT].hp);
    expect(UNIT_STATS[UTYPE.GRUNT].hp).toBe(1);
    expect(UNIT_STATS[UTYPE.GIANT].hp).toBe(40);
  });

  it('stores team, type, positions, prevZ and gateMask', () => {
    const u = createUnits(4);
    const i = spawnUnit(u, TEAM.ENEMY, UTYPE.GIANT, -2.5, 17.5, 0b101);
    expect(u.team[i]).toBe(TEAM.ENEMY);
    expect(u.type[i]).toBe(UTYPE.GIANT);
    expect(u.x[i]).toBeCloseTo(-2.5);
    expect(u.z[i]).toBeCloseTo(17.5);
    expect(u.prevZ[i]).toBeCloseTo(17.5);
    expect(u.gateMask[i]).toBe(0b101);
    const j = spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, 0, 0);
    expect(u.gateMask[j]).toBe(0);
  });
});
