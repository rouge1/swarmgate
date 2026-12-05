/**
 * Unit store: structure of arrays, packed live slots in 0..count-1.
 * M0: fully implemented. No outside state; speed comes from UNIT_STATS.
 */
import { UNIT_STATS } from '../contracts.js';

/**
 * Allocate every typed array once at the given capacity.
 *
 * @param {number} capacity Maximum live units the store can hold.
 * @returns {import('../contracts.js').Units} Empty store with count 0.
 */
export function createUnits(capacity) {
  return {
    count: 0,
    nextId: 1,
    capacity,
    x: new Float32Array(capacity),
    z: new Float32Array(capacity),
    prevZ: new Float32Array(capacity),
    hp: new Float32Array(capacity),
    team: new Uint8Array(capacity),
    type: new Uint8Array(capacity),
    gateMask: new Uint32Array(capacity),
    id: new Uint32Array(capacity),
  };
}

/**
 * Append one unit. Sets hp from UNIT_STATS, prevZ = z, and a fresh id.
 *
 * @param {import('../contracts.js').Units} u Store.
 * @param {number} team TEAM.PLAYER or TEAM.ENEMY.
 * @param {number} type UTYPE.GRUNT or UTYPE.GIANT.
 * @param {number} x Spawn x.
 * @param {number} z Spawn z.
 * @param {number} [gateMask] Gates already passed (default 0).
 * @returns {number} Slot index, or -1 when the store is full.
 */
export function spawnUnit(u, team, type, x, z, gateMask = 0) {
  if (u.count >= u.capacity) {
    return -1;
  }
  const i = u.count;
  u.count = i + 1;
  const stats = UNIT_STATS[type];
  u.x[i] = x;
  u.z[i] = z;
  u.prevZ[i] = z;
  u.hp[i] = stats ? stats.hp : 1;
  u.team[i] = team;
  u.type[i] = type;
  u.gateMask[i] = gateMask >>> 0;
  u.id[i] = u.nextId;
  u.nextId = u.nextId + 1;
  return i;
}

/**
 * Mark a slot dead (hp = 0). Removed on the next compact.
 *
 * @param {import('../contracts.js').Units} u Store.
 * @param {number} i Slot index.
 */
export function killUnit(u, i) {
  u.hp[i] = 0;
}

/**
 * Remove slots with hp <= 0 in place, keeping survivor order.
 * Moves survivors down without any allocation.
 *
 * @param {import('../contracts.js').Units} u Store.
 */
export function compactUnits(u) {
  let w = 0;
  const n = u.count;
  for (let r = 0; r < n; r++) {
    if (u.hp[r] <= 0) {
      continue;
    }
    if (w !== r) {
      u.x[w] = u.x[r];
      u.z[w] = u.z[r];
      u.prevZ[w] = u.prevZ[r];
      u.hp[w] = u.hp[r];
      u.team[w] = u.team[r];
      u.type[w] = u.type[r];
      u.gateMask[w] = u.gateMask[r];
      u.id[w] = u.id[r];
    }
    w++;
  }
  u.count = w;
}
