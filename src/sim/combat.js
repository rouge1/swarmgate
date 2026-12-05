/**
 * Melee resolution: 1-for-1 annihilation by HP.
 * Owner: T2. TODO(T2): implement nearest-enemy lookup and capped clash events.
 */

/**
 * Run one combat pass over the unit store.
 * Owner: T2. TODO(T2): both sides lose min(hpA, hpB); cap clash events at 20.
 *
 * @param {import('../contracts.js').Units} units Unit store.
 * @param {{ cellSize: number, halfWidth: number, length: number }} hash Rebuilt hash.
 * @param {import('../contracts.js').SimEvent[]} events Queue to append to.
 */
export function resolveCombat(units, hash, events) {
  void units;
  void hash;
  void events;
}
