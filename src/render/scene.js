/**
 * Renderer, camera, lights, resize and pixel-ratio cap.
 * Owner: T4. TODO(T4): implement WebGLRenderer setup from a canvas.
 */

/**
 * Create the renderer, scene and lane camera for a canvas.
 * Owner: T4. TODO(T4): hemisphere + directional lights, resize handler.
 *
 * @param {HTMLCanvasElement} canvas Canvas to render into.
 * @returns {{ renderer: null, scene: null, camera: null,
 *   render(): void, resize(): void, dispose(): void }} Scene handle.
 */
export function createScene(canvas) {
  void canvas;
  return {
    renderer: null,
    scene: null,
    camera: null,
    render() {},
    resize() {},
    dispose() {},
  };
}
