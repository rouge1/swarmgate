/**
 * Floating combat numbers ("+10", "x2") as pooled canvas-texture sprites.
 * Owner: T8. TODO(T8): implement pooled sprites that rise and fade in 0.8 s.
 */

/**
 * Create the floater pool.
 * Owner: T8. TODO(T8): fixed sprite pool, canvas textures, no allocs in spawn.
 *
 * @param {object} scene three.js scene to add sprites to.
 * @returns {{ spawn(text: string, x: number, y: number, z: number, color: string): void,
 *   update(dt: number): void, dispose(): void }} Floaters handle.
 */
export function createFloaters(scene) {
  void scene;
  return {
    spawn(text, x, y, z, color) {
      void text;
      void x;
      void y;
      void z;
      void color;
    },
    update(dt) {
      void dt;
    },
    dispose() {},
  };
}
