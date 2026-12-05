/**
 * Grunt crowd: one InstancedMesh per team, synced from the SoA each frame.
 * Owner: T5. TODO(T5): implement instancing, y-bob and forward lean.
 */

/**
 * Create the grunt crowd renderer.
 * Owner: T5. TODO(T5): InstancedMesh per team, count = n, no per-frame allocs.
 *
 * @param {object} scene three.js scene to add meshes to.
 * @param {Map<string, object>} assets Preloaded models by url.
 * @returns {{ sync(units: import('../contracts.js').Units, t: number): void,
 *   dispose(): void }} Crowd handle.
 */
export function createCrowd(scene, assets) {
  void scene;
  void assets;
  return {
    sync(units, t) {
      void units;
      void t;
    },
    dispose() {},
  };
}
