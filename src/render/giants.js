/**
 * Giants: up to MAX_GIANTS cloned skinned Knights keyed by unit id.
 * Owner: T5. TODO(T5): implement SkeletonUtils.clone pool and Running_A clip.
 */

/**
 * Create the giant renderer.
 * Owner: T5. TODO(T5): clone pool, per-id sync, animation mixer update.
 *
 * @param {object} scene three.js scene to add meshes to.
 * @param {Map<string, object>} assets Preloaded models by url.
 * @returns {{ sync(units: import('../contracts.js').Units, t: number, dt: number): void,
 *   dispose(): void }} Giants handle.
 */
export function createGiants(scene, assets) {
  void scene;
  void assets;
  return {
    sync(units, t, dt) {
      void units;
      void t;
      void dt;
    },
    dispose() {},
  };
}
