/**
 * Pooled billboard particle sprites (smoke, spark, star).
 * Owner: T8. TODO(T8): implement pooled additive sprites from the fx pack.
 */

/**
 * Create the particle pool.
 * Owner: T8. TODO(T8): fixed pool of <= 200 sprites, no allocs after warm-up.
 *
 * @param {object} scene three.js scene to add sprites to.
 * @param {Map<string, object>} assets Preloaded textures/models by url.
 * @returns {{ burst(kind: 'smoke'|'spark'|'star', x: number, y: number, z: number, n: number): void,
 *   update(dt: number): void, dispose(): void }} Particles handle.
 */
export function createParticles(scene, assets) {
  void scene;
  void assets;
  return {
    burst(kind, x, y, z, n) {
      void kind;
      void x;
      void y;
      void z;
      void n;
    },
    update(dt) {
      void dt;
    },
    dispose() {},
  };
}
