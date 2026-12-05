/**
 * Top-level sim: createSim / stepSim.
 * Owner: T3. TODO(T3): implement cannon, movement, waves, win/lose, stars.
 */
import { DT, MAX_UNITS } from '../contracts.js';
import { createUnits } from './units.js';
import { createGates } from './gates.js';

/**
 * Create a sim for a level. Fills every SimState field from the level:
 * units from createUnits(MAX_UNITS), gates from createGates, status
 * 'playing', zeros elsewhere. Owner: T3. TODO(T3): seed rng, keepSpawn timers.
 *
 * @param {import('../contracts.js').Level} level Level definition.
 * @param {number} seed RNG seed.
 * @returns {import('../contracts.js').Sim} New sim with an empty event queue.
 */
export function createSim(level, seed) {
  void seed;
  const lvl = level || {};
  const fortHp = lvl.fortHp || 0;
  const keepHp = lvl.keepHp || 0;
  const state = {
    time: 0,
    units: createUnits(MAX_UNITS),
    gates: createGates(lvl.gates || []),
    cannonX: 0,
    fortHp,
    fortHpMax: fortHp,
    keepHp,
    keepHpMax: keepHp,
    surge: 0,
    status: 'playing',
    stats: { fired: 0, peakPlayerCount: 0 },
  };
  return { state, events: [] };
}

/**
 * Advance the sim by exactly DT. Pushes events onto sim.events.
 * Owner: T3. TODO(T3): implement the full step (only time moves for now).
 *
 * @param {import('../contracts.js').Sim} sim Sim to advance.
 * @param {import('../contracts.js').InputState} input Input for this step.
 */
export function stepSim(sim, input) {
  void input;
  sim.state.time += DT;
}
