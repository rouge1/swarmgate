/**
 * Seeded RNG (mulberry32). Used by the sim so runs stay deterministic.
 * Pure: no outside state, same seed gives the same stream.
 */

/**
 * Create a new seeded random stream.
 *
 * @param {number} seed Any integer seed.
 * @returns {{ next(): number, int(min: number, maxInclusive: number): number,
 *   range(min: number, max: number): number, state(): number }}
 *   next: float in [0, 1); int: integer in [min, maxInclusive];
 *   range: float in [min, max); state: current internal state.
 */
export function createRng(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    int(min, maxInclusive) {
      const span = maxInclusive - min + 1;
      return min + Math.floor(this.next() * span);
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
    state() {
      return a >>> 0;
    },
  };
}
