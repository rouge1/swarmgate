/**
 * Uniform spatial hash over the lane for melee lookups.
 * Owner: T2. TODO(T2): implement flat-array grid with no per-frame allocation.
 */

/**
 * Create an empty hash covering the lane.
 * Owner: T2. TODO(T2): allocate flat Int32 cell arrays here.
 *
 * @param {number} cellSize Cell size in world units.
 * @param {number} halfWidth Half width of the covered area.
 * @param {number} length Length of the covered area.
 * @returns {{ cellSize: number, halfWidth: number, length: number }} Hash object.
 */
export function createHash(cellSize, halfWidth, length) {
  return { cellSize, halfWidth, length };
}

/**
 * Rebuild the hash from current unit positions. Reuses internal arrays.
 * Owner: T2. TODO(T2): implement the rebuild pass.
 *
 * @param {{ cellSize: number, halfWidth: number, length: number }} hash Hash.
 * @param {import('../contracts.js').Units} units Unit store.
 */
export function rebuildHash(hash, units) {
  void hash;
  void units;
}

/**
 * Collect indices of units near (x, z) into outIndices.
 * Owner: T2. TODO(T2): implement the cell gather.
 *
 * @param {{ cellSize: number, halfWidth: number, length: number }} hash Hash.
 * @param {number} x Query x.
 * @param {number} z Query z.
 * @param {number} radius Query radius.
 * @param {Int32Array|number[]} outIndices Caller-owned scratch to fill.
 * @returns {number} Count of indices written.
 */
export function queryNeighbors(hash, x, z, radius, outIndices) {
  void hash;
  void x;
  void z;
  void radius;
  void outIndices;
  return 0;
}
