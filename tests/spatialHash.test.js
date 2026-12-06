import { describe, expect, it } from 'vitest';
import { CELL_SIZE, LANE_HALF_WIDTH, LANE_LENGTH, TEAM, UTYPE } from '../src/contracts.js';
import { createHash, queryNeighbors, rebuildHash } from '../src/sim/spatialHash.js';
import { createRng } from '../src/sim/rng.js';
import { createUnits, spawnUnit } from '../src/sim/units.js';

describe('spatial hash', () => {
  it('query returns every unit within radius (vs brute force)', () => {
    const rng = createRng(1234);
    const hash = createHash(CELL_SIZE, LANE_HALF_WIDTH, LANE_LENGTH);

    // 500 random live units spread over the lane.
    const units = createUnits(500);
    for (let i = 0; i < 500; i++) {
      spawnUnit(
        units,
        i % 2 === 0 ? TEAM.PLAYER : TEAM.ENEMY,
        i % 10 === 0 ? UTYPE.GIANT : UTYPE.GRUNT,
        rng.range(-LANE_HALF_WIDTH, LANE_HALF_WIDTH),
        rng.range(0, LANE_LENGTH),
      );
    }
    rebuildHash(hash, units);

    const out = new Int32Array(500);
    for (let q = 0; q < 50; q++) {
      const qx = rng.range(-LANE_HALF_WIDTH, LANE_HALF_WIDTH);
      const qz = rng.range(0, LANE_LENGTH);
      const radius = rng.range(0.5, 3);

      const count = queryNeighbors(hash, qx, qz, radius, out);
      expect(count).toBeGreaterThanOrEqual(0);
      expect(count).toBeLessThanOrEqual(500);

      // Collect the query result into a set.
      const got = new Set();
      for (let k = 0; k < count; k++) got.add(out[k]);

      // Brute force: every unit within radius must appear in the result.
      // (The query is a broad-phase cell scan, so the result may be a superset.)
      for (let i = 0; i < units.count; i++) {
        const dx = units.x[i] - qx;
        const dz = units.z[i] - qz;
        if (dx * dx + dz * dz <= radius * radius) {
          expect(got.has(i), `unit ${i} missed at query ${q}`).toBe(true);
        }
      }
    }
  });

  it('handles out-of-range positions without crashing', () => {
    const hash = createHash(CELL_SIZE, LANE_HALF_WIDTH, LANE_LENGTH);
    const units = createUnits(8);
    // Units far outside the covered box still get indexed (clamped to edges).
    spawnUnit(units, TEAM.PLAYER, UTYPE.GRUNT, -1000, -500);
    spawnUnit(units, TEAM.PLAYER, UTYPE.GRUNT, 1000, 5000);
    spawnUnit(units, TEAM.ENEMY, UTYPE.GRUNT, -LANE_HALF_WIDTH - 50, -2.5);
    rebuildHash(hash, units);

    const out = new Int32Array(16);
    // Queries at absurd coordinates must clamp, never go out of bounds.
    expect(queryNeighbors(hash, -100000, -100000, 1, out)).toBeGreaterThanOrEqual(0);
    expect(queryNeighbors(hash, 100000, 100000, 1, out)).toBeGreaterThanOrEqual(0);
    expect(queryNeighbors(hash, 0, 30, 0, out)).toBeGreaterThanOrEqual(0);
    // Zero/negative radius still works as a point query.
    expect(queryNeighbors(hash, 0, 0, -1, out)).toBeGreaterThanOrEqual(0);

    // The clamped corner units must be findable near their clamped position.
    const count = queryNeighbors(hash, -LANE_HALF_WIDTH, -2, 1, out);
    const found = new Set();
    for (let k = 0; k < count; k++) found.add(out[k]);
    expect(found.has(0)).toBe(true);
    expect(found.has(2)).toBe(true);
  });

  it('never writes past outIndices.length', () => {
    const rng = createRng(77);
    const hash = createHash(CELL_SIZE, LANE_HALF_WIDTH, LANE_LENGTH);
    const units = createUnits(3000);
    // Dense cluster so a big-radius query overflows a small buffer.
    for (let i = 0; i < 3000; i++) {
      spawnUnit(
        units,
        TEAM.PLAYER,
        UTYPE.GRUNT,
        rng.range(-LANE_HALF_WIDTH, LANE_HALF_WIDTH),
        rng.range(0, 10),
      );
    }
    rebuildHash(hash, units);

    const tiny = new Int32Array(4);
    const n = queryNeighbors(hash, 0, 5, 10, tiny);
    expect(n).toBe(4); // capped exactly at the buffer length

    const big = new Int32Array(3000);
    const all = queryNeighbors(hash, 0, 5, 10, big);
    expect(all).toBe(3000); // everything is within the huge query square
  });

  it('does not index dead units', () => {
    const hash = createHash(CELL_SIZE, LANE_HALF_WIDTH, LANE_LENGTH);
    const units = createUnits(4);
    const a = spawnUnit(units, TEAM.PLAYER, UTYPE.GRUNT, 0, 0);
    const b = spawnUnit(units, TEAM.ENEMY, UTYPE.GRUNT, 0.1, 0.1);
    const c = spawnUnit(units, TEAM.ENEMY, UTYPE.GRUNT, 0.2, 0.2);
    units.hp[b] = 0; // killed but not yet compacted
    rebuildHash(hash, units);

    const out = new Int32Array(8);
    const count = queryNeighbors(hash, 0, 0, 1, out);
    const found = new Set();
    for (let k = 0; k < count; k++) found.add(out[k]);
    expect(found.has(a)).toBe(true);
    expect(found.has(c)).toBe(true);
    expect(found.has(b), 'dead unit indexed').toBe(false);
    expect(count).toBe(2);
  });
});
