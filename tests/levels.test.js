import { describe, expect, it } from 'vitest';
import { loadLevel, validateLevel } from '../src/sim/levels.js';
import validLevel from './fixtures/valid.json';

/**
 * Deep-copy the valid fixture so each case can mutate one field.
 *
 * @returns {import('../src/contracts.js').Level} Fresh valid level.
 */
function freshValid() {
  return JSON.parse(JSON.stringify(validLevel));
}

describe('validateLevel', () => {
  it('accepts the valid fixture with no errors', () => {
    const result = validateLevel(validLevel);
    expect(result.ok).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('rejects a missing id', () => {
    const level = freshValid();
    delete level.id;
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('id'))).toBe(true);
  });

  it('rejects an empty name', () => {
    const level = freshValid();
    level.name = '';
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('name'))).toBe(true);
  });

  it('rejects a non-positive fortHp', () => {
    const level = freshValid();
    level.fortHp = -5;
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('fortHp'))).toBe(true);
  });

  it('rejects a zero keepHp', () => {
    const level = freshValid();
    level.keepHp = 0;
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('keepHp'))).toBe(true);
  });

  it('rejects a missing gates array', () => {
    const level = freshValid();
    delete level.gates;
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('gates'))).toBe(true);
  });

  it('rejects a gate id outside 0-31', () => {
    const level = freshValid();
    level.gates[0].id = 32;
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('gates[0].id'))).toBe(true);
  });

  it('rejects duplicate gate ids', () => {
    const level = freshValid();
    level.gates[1].id = level.gates[0].id;
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('gates[1].id'))).toBe(true);
  });

  it('rejects a bad gate op naming the field', () => {
    const level = freshValid();
    level.gates[0].op = 'times';
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('gates[0].op'))).toBe(true);
  });

  it('rejects mul value 1', () => {
    const level = freshValid();
    level.gates[0].value = 1;
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('gates[0].value'))).toBe(true);
  });

  it('rejects a gate x outside the lane', () => {
    const level = freshValid();
    level.gates[0].x = 99;
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('gates[0].x'))).toBe(true);
  });

  it('rejects a gate z on the fort line', () => {
    const level = freshValid();
    level.gates[0].z = 0;
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('gates[0].z'))).toBe(true);
  });

  it('rejects a non-positive gate width', () => {
    const level = freshValid();
    level.gates[0].width = 0;
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('gates[0].width'))).toBe(true);
  });

  it('rejects a move with non-positive speed', () => {
    const level = freshValid();
    level.gates[1].move.speed = 0;
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('gates[1].move.speed'))).toBe(true);
  });

  it('rejects uses below 1', () => {
    const level = freshValid();
    level.gates[1].uses = 0;
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('gates[1].uses'))).toBe(true);
  });

  it('rejects a negative wave time', () => {
    const level = freshValid();
    level.waves[0].t = -1;
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('waves[0].t'))).toBe(true);
  });

  it('rejects a zero wave count', () => {
    const level = freshValid();
    level.waves[0].count = 0;
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('waves[0].count'))).toBe(true);
  });

  it('rejects an unknown wave type', () => {
    const level = freshValid();
    level.waves[0].type = 'TANK';
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('waves[0].type'))).toBe(true);
  });

  it('rejects a negative wave spread', () => {
    const level = freshValid();
    level.waves[0].spread = -1;
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('waves[0].spread'))).toBe(true);
  });

  it('rejects a keepSpawn that never ticks', () => {
    const level = freshValid();
    level.keepSpawn.every = 0;
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('keepSpawn.every'))).toBe(true);
  });

  it('rejects a prop with an empty model', () => {
    const level = freshValid();
    level.props[0].model = '';
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('props[0].model'))).toBe(true);
  });

  it('rejects a non-string note', () => {
    const level = freshValid();
    level.note = 42;
    const result = validateLevel(level);
    expect(result.ok).toBe(false);
    expect(result.errors.some((e) => e.includes('note'))).toBe(true);
  });

  it('rejects a non-object level', () => {
    expect(validateLevel(null).ok).toBe(false);
    expect(validateLevel([]).ok).toBe(false);
  });
});

describe('loadLevel', () => {
  it('throws on invalid levels, listing the errors', () => {
    const level = freshValid();
    level.gates[0].op = 'times';
    expect(() => loadLevel(level)).toThrow(/gates\[0\]\.op/);
  });

  it('fills waves and props defaults', () => {
    const level = freshValid();
    delete level.waves;
    delete level.props;
    const loaded = loadLevel(level);
    expect(loaded.waves).toEqual([]);
    expect(loaded.props).toEqual([]);
  });

  it('returns a deep copy', () => {
    const loaded = loadLevel(freshValid());
    loaded.gates[0].x = 999;
    expect(validLevel.gates[0].x).toBe(-2);
  });
});
