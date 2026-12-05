import { describe, expect, it } from 'vitest';
import * as contracts from '../src/contracts.js';

describe('contracts §4.1 constants', () => {
  it('matches the frozen scalar values', () => {
    expect(contracts.DT).toBeCloseTo(1 / 60);
    expect(contracts.MAX_UNITS).toBe(3000);
    expect(contracts.LANE_HALF_WIDTH).toBe(6);
    expect(contracts.LANE_LENGTH).toBe(60);
    expect(contracts.CANNON_Z).toBe(-1);
    expect(contracts.FIRE_RATE).toBe(6);
    expect(contracts.SURGE_COST).toBe(40);
    expect(contracts.CELL_SIZE).toBe(1);
    expect(contracts.COMBAT_RADIUS).toBe(0.45);
    expect(contracts.MAX_SPAWN_PER_GATE_PASS).toBe(30);
    expect(contracts.MAX_GIANTS).toBe(6);
    expect(contracts.ADD_RECHARGE).toBe(1.5);
    expect(contracts.GIANT_GATE_DAMAGE).toBe(10);
  });

  it('matches team, unit type and stat tables', () => {
    expect(contracts.TEAM).toEqual({ PLAYER: 0, ENEMY: 1 });
    expect(contracts.UTYPE).toEqual({ GRUNT: 0, GIANT: 1 });
    expect(contracts.UNIT_STATS[contracts.UTYPE.GRUNT]).toEqual({
      hp: 1,
      speed: 4.0,
      radius: 0.25,
    });
    expect(contracts.UNIT_STATS[contracts.UTYPE.GIANT]).toEqual({
      hp: 40,
      speed: 2.0,
      radius: 0.9,
    });
  });

  it('freezes the object constants', () => {
    for (const key of ['TEAM', 'UTYPE', 'UNIT_STATS', 'EVENTS', 'GATE_OPS', 'WEAR_TIERS']) {
      expect(Object.isFrozen(contracts[key]), key).toBe(true);
    }
  });

  it('matches the gate limits and wear tiers', () => {
    expect(contracts.GATE_OPS).toEqual(['mul', 'add', 'sub', 'div']);
    expect(contracts.MAX_GATES).toBe(32);
    expect(contracts.WEAR_TIERS).toEqual({ mul: [3, 2], add: [10, 5] });
  });
});

describe('contracts §4.4 event names', () => {
  it('maps to the exact type strings', () => {
    expect(contracts.EVENTS).toEqual({
      FIRED: 'fired',
      GATE_PASSED: 'gatePassed',
      GATE_WORN: 'gateWorn',
      CLASH: 'clash',
      KEEP_HIT: 'keepHit',
      FORT_HIT: 'fortHit',
      SURGE_READY: 'surgeReady',
      WON: 'won',
      LOST: 'lost',
    });
  });
});

describe('contracts module shape', () => {
  it('exports no functions', () => {
    for (const [key, value] of Object.entries(contracts)) {
      expect(typeof value, `export "${key}"`).not.toBe('function');
    }
  });
});
