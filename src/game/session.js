/**
 * One level being played: sim plus the render views built for it.
 * Owner: M2 integration.
 *
 * `play()` disposes the previous session first, so leaving a session
 * (retry, next, menu) never leaks world/crowd/giant/gate meshes between
 * levels. Only this module imports the sim builders and the render builders
 * together; failures warn with a `[swarmgate]` prefix instead of crashing.
 */

import { createSim } from '../sim/sim.js';
import { loadLevel } from '../sim/levels.js';
import { getLevel } from '../levels/index.js';
import { buildWorld } from '../render/world.js';
import { createCrowd } from '../render/crowd.js';
import { createGiants } from '../render/giants.js';
import { createGateViews } from '../render/gates.js';

/**
 * Create a session bound to a three.js scene and the preloaded asset map.
 *
 * @param {object} scene three.js scene the views are added to.
 * @param {Map<string, object>} assets Preloaded models by url.
 * @returns {{ sim: object|null, level: object|null, levelId: number,
 *   world: object|null, crowd: object|null, giants: object|null,
 *   gateViews: object|null,
 *   play(levelId: number, attempt: number): object|null,
 *   dispose(): void }} Session handle (mutable fields, no allocation).
 */
export function createSession(scene, assets) {
  const session = {
    sim: null,
    level: null,
    levelId: 0,
    world: null,
    crowd: null,
    giants: null,
    gateViews: null,

    /**
     * Start a level, disposing the previous session first.
     *
     * @param {number} levelId Level id (1-based).
     * @param {number} attempt Attempt number (0 on first play); the seed is
     *   `levelId * 1000 + attempt` so retries differ deterministically.
     * @returns {object|null} The new sim, or null on a missing/bad level.
     */
    play(levelId, attempt) {
      session.dispose();
      const def = getLevel(levelId);
      if (def === null || def === undefined) {
        console.warn(`[swarmgate] unknown level ${levelId}`);
        return null;
      }
      let level;
      try {
        level = loadLevel(def);
      } catch (err) {
        console.warn(`[swarmgate] bad level ${levelId}: ${err && err.message ? err.message : err}`);
        return null;
      }
      const sim = createSim(level, levelId * 1000 + attempt);
      session.world = buildWorld(scene, level, assets);
      session.crowd = createCrowd(scene, assets);
      session.giants = createGiants(scene, assets);
      session.gateViews = createGateViews(scene, sim.state.gates);
      session.sim = sim;
      session.level = level;
      session.levelId = levelId;
      return sim;
    },

    /** Dispose every view of the current session, if any. */
    dispose() {
      if (session.gateViews !== null) {
        session.gateViews.dispose();
        session.gateViews = null;
      }
      if (session.giants !== null) {
        session.giants.dispose();
        session.giants = null;
      }
      if (session.crowd !== null) {
        session.crowd.dispose();
        session.crowd = null;
      }
      if (session.world !== null) {
        session.world.dispose();
        session.world = null;
      }
      session.sim = null;
      session.level = null;
      session.levelId = 0;
    },
  };
  return session;
}
