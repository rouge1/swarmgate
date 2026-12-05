/**
 * Gate panels with number labels plus wear and recharge rings.
 * Owner: T4. TODO(T4): implement translucent panels and canvas-texture labels.
 */

/**
 * Create gate views for a level's gates.
 * Owner: T4. TODO(T4): panels, number sprites, wear/recharge rings.
 *
 * @param {object} scene three.js scene to add meshes to.
 * @param {import('../contracts.js').Gate[]} gates Runtime gates to mirror.
 * @returns {{ sync(gates: import('../contracts.js').Gate[], t: number): void,
 *   dispose(): void }} Gate views handle.
 */
export function createGateViews(scene, gates) {
  void scene;
  void gates;
  return {
    sync(gatesToSync, t) {
      void gatesToSync;
      void t;
    },
    dispose() {},
  };
}
