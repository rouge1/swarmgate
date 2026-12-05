/**
 * Lane, fort, keep and props built from a level definition.
 * Owner: T4. TODO(T4): implement static world meshes and blob shadows.
 */

/**
 * Build the static world for a level.
 * Owner: T4. TODO(T4): lane tiles, fort, keep, props from level.
 *
 * @param {object} scene three.js scene to add meshes to.
 * @param {import('../contracts.js').Level} level Level definition.
 * @param {Map<string, object>} assets Preloaded models by url.
 * @returns {{ update(state: import('../contracts.js').SimState, t: number): void,
 *   dispose(): void }} World handle.
 */
export function buildWorld(scene, level, assets) {
  void scene;
  void level;
  void assets;
  return {
    update(state, t) {
      void state;
      void t;
    },
    dispose() {},
  };
}
