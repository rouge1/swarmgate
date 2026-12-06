/**
 * Uniform spatial hash over the lane for melee lookups.
 * Owner: T2.
 *
 * A flat-array grid built with a counting sort, so rebuild and query stay
 * allocation-free (all typed arrays are created once in createHash and reused
 * every step). Covers x in [-halfWidth, halfWidth] and z in [-2, length + 2];
 * positions outside that box clamp into the edge cells, so queries never index
 * out of bounds.
 */
import { MAX_UNITS } from '../contracts.js';

/**
 * Create an empty hash covering the lane. Allocates every flat array once.
 *
 * @param {number} cellSize Cell size in world units.
 * @param {number} halfWidth Half width of the covered area.
 * @param {number} length Length of the covered area.
 * @returns {{
 *   cellSize: number, halfWidth: number, length: number,
 *   x0: number, z0: number, cols: number, rows: number, cells: number,
 *   cellStart: Int32Array, cellCount: Int32Array,
 *   sorted: Int32Array, cellIdx: Int32Array
 * }} Hash object.
 */
export function createHash(cellSize, halfWidth, length) {
  const x0 = -halfWidth;
  const z0 = -2;
  const cols = Math.max(1, Math.ceil((2 * halfWidth) / cellSize));
  const rows = Math.max(1, Math.ceil((length + 4) / cellSize));
  const cells = cols * rows;
  return {
    cellSize,
    halfWidth,
    length,
    x0,
    z0,
    cols,
    rows,
    cells,
    cellStart: new Int32Array(cells + 1),
    cellCount: new Int32Array(cells),
    sorted: new Int32Array(MAX_UNITS),
    cellIdx: new Int32Array(MAX_UNITS),
  };
}

/**
 * Rebuild the hash from current unit positions. Counts live units per cell,
 * prefix-sums the counts, then fills `sorted` — a counting sort in O(n + cells)
 * with no allocation. Dead units (hp <= 0) are not indexed.
 *
 * @param {object} hash Hash from createHash.
 * @param {import('../contracts.js').Units} units Unit store.
 */
export function rebuildHash(hash, units) {
  const { cellStart, cellCount, sorted, cellIdx, cols, rows, cells, cellSize, x0, z0 } = hash;
  const n = units.count;
  const x = units.x;
  const z = units.z;
  const hp = units.hp;

  // Pass 1: count live units per cell, remembering each unit's cell.
  cellCount.fill(0);
  for (let i = 0; i < n; i++) {
    if (hp[i] <= 0) continue;
    let cx = Math.floor((x[i] - x0) / cellSize);
    if (cx < 0) cx = 0;
    else if (cx >= cols) cx = cols - 1;
    let cz = Math.floor((z[i] - z0) / cellSize);
    if (cz < 0) cz = 0;
    else if (cz >= rows) cz = rows - 1;
    const cell = cz * cols + cx;
    cellIdx[i] = cell;
    cellCount[cell]++;
  }

  // Pass 2: prefix sums -> cellStart[c] is the write offset for cell c.
  let acc = 0;
  for (let c = 0; c < cells; c++) {
    cellStart[c] = acc;
    acc += cellCount[c];
  }
  cellStart[cells] = acc;

  // Pass 3: scatter unit indices into sorted, grouped by cell. cellCount is
  // reused as a per-cell write cursor and ends up holding the final counts.
  cellCount.fill(0);
  for (let i = 0; i < n; i++) {
    if (hp[i] <= 0) continue;
    const cell = cellIdx[i];
    sorted[cellStart[cell] + cellCount[cell]] = i;
    cellCount[cell]++;
  }
}

/**
 * Collect indices of units in every cell overlapping the square
 * [x - radius, x + radius] x [z - radius, z + radius] into outIndices.
 * Returns the number written. Out-of-range cell coords clamp to the edge, and
 * writes stop once outIndices is full, so it never overflows or goes OOB.
 *
 * @param {object} hash Hash from createHash.
 * @param {number} x Query x.
 * @param {number} z Query z.
 * @param {number} radius Query radius.
 * @param {Int32Array|number[]} outIndices Caller-owned scratch to fill.
 * @returns {number} Count of indices written.
 */
export function queryNeighbors(hash, x, z, radius, outIndices) {
  const { cellStart, cellCount, sorted, cols, rows, cellSize, x0, z0 } = hash;
  const maxOut = outIndices.length;
  let out = 0;

  let cx0 = Math.floor((x - radius - x0) / cellSize);
  if (cx0 < 0) cx0 = 0;
  else if (cx0 >= cols) cx0 = cols - 1;
  let cx1 = Math.floor((x + radius - x0) / cellSize);
  if (cx1 < 0) cx1 = 0;
  else if (cx1 >= cols) cx1 = cols - 1;
  let cz0 = Math.floor((z - radius - z0) / cellSize);
  if (cz0 < 0) cz0 = 0;
  else if (cz0 >= rows) cz0 = rows - 1;
  let cz1 = Math.floor((z + radius - z0) / cellSize);
  if (cz1 < 0) cz1 = 0;
  else if (cz1 >= rows) cz1 = rows - 1;

  for (let cz = cz0; cz <= cz1; cz++) {
    const rowBase = cz * cols;
    for (let cx = cx0; cx <= cx1; cx++) {
      const cell = rowBase + cx;
      const start = cellStart[cell];
      const cnt = cellCount[cell];
      for (let k = 0; k < cnt; k++) {
        if (out >= maxOut) return out;
        outIndices[out++] = sorted[start + k];
      }
    }
  }
  return out;
}