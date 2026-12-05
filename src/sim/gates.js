/**
 * Gate runtime state, crossing detection, ops and wear-out.
 * Owner: T1. TODO(T1): implement crossing test, ops, wear-out, moving gates.
 */

/**
 * Build runtime gate objects from level gate definitions.
 *
 * T1 will wire the full op state here. For now every gate starts fresh:
 * processed 0, recharge 0, counter 0, alive true, baseX = x.
 *
 * @param {import('../contracts.js').LevelGate[]} levelGates Gate definitions.
 * @returns {import('../contracts.js').Gate[]} Runtime gates.
 */
export function createGates(levelGates) {
  const defs = levelGates || [];
  return defs.map((g) => ({
    id: g.id,
    x: g.x,
    baseX: g.x,
    z: g.z,
    width: g.width,
    op: g.op,
    value: g.value,
    move: g.move,
    uses: g.uses,
    processed: 0,
    recharge: 0,
    counter: 0,
    alive: true,
  }));
}

/**
 * Move oscillating gates: x = baseX + amp * sin(time * speed).
 * Owner: T1. TODO(T1): implement moving gates.
 *
 * @param {import('../contracts.js').Gate[]} gates Runtime gates.
 * @param {number} time Sim time in seconds.
 */
export function updateGates(gates, time) {
  void gates;
  void time;
}

/**
 * Detect gate crossings and apply ops (spawn/kill clones, wear-out, events).
 * Owner: T1. TODO(T1): implement ops, wear-out and crossing events.
 *
 * @param {import('../contracts.js').Units} units Unit store.
 * @param {import('../contracts.js').Gate[]} gates Runtime gates.
 * @param {{ next(): number }} rng Seeded random stream.
 * @param {import('../contracts.js').SimEvent[]} events Queue to append to.
 */
export function applyGates(units, gates, rng, events) {
  void units;
  void gates;
  void rng;
  void events;
}
