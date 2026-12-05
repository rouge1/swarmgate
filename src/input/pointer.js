/**
 * Drag-to-aim, hold-to-fire and surge button input.
 * Owner: T6. TODO(T6): implement pointer capture, raycast aim and key fallback.
 */

/**
 * Create pointer input for a canvas.
 * Owner: T6. TODO(T6): pointer events, screen-x to world aimX, keyboard keys.
 *
 * @param {HTMLCanvasElement} canvas Canvas receiving pointer events.
 * @param {object} camera three.js camera used for the aim raycast.
 * @returns {{ getInput(): import('../contracts.js').InputState,
 *   onFirstGesture(fn: () => void): void, dispose(): void }} Input handle.
 */
export function createPointerInput(canvas, camera) {
  void canvas;
  void camera;
  return {
    getInput() {
      return { aimX: 0, firing: false, surge: false };
    },
    onFirstGesture(fn) {
      void fn;
    },
    dispose() {},
  };
}
