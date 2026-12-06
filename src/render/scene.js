/**
 * Renderer, camera, lights, resize and pixel-ratio cap.
 * Owner: T4.
 */
import * as THREE from 'three';

/** Sky-blue background color (also used for fog). */
const SKY_COLOR = 0x87ceeb;

/** Landscape base vertical field of view, in degrees. */
const BASE_FOV = 55;

/**
 * Create the renderer, scene and lane camera for a canvas.
 *
 * Camera sits behind and above the cannon looking up the lane (+Z). When the
 * canvas is portrait (aspect < 1) the FOV widens and the camera pulls back so
 * the lane stays usable.
 *
 * @param {HTMLCanvasElement} canvas Canvas to render into.
 * @returns {{ renderer: import('three').WebGLRenderer,
 *   scene: import('three').Scene, camera: import('three').PerspectiveCamera,
 *   shake(amplitude: number, duration: number): void,
 *   render(): void, resize(): void, dispose(): void }} Scene handle.
 */
export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY_COLOR);
  scene.fog = new THREE.Fog(SKY_COLOR, 70, 175);

  const camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.1, 300);

  // Bright toy-like lighting: soft sky fill + one warm-ish key light.
  const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x8aa864, 0.9);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xfff6e8, 1.6);
  dir.position.set(6, 14, -4);
  scene.add(dir);

  // Camera shake state (no allocations): `shake()` arms an impulse, and
  // `render()` re-applies the offset around the stored base position each
  // frame, restoring it first so the camera never drifts.
  const basePos = new THREE.Vector3(0, 13, -13);
  let shakeAmp = 0;
  let shakeDur = 0;
  let shakeStart = -Infinity;

  /**
   * Kick a decaying screen shake.
   *
   * @param {number} amplitude Peak offset in world units.
   * @param {number} duration Shake length in seconds.
   */
  function shake(amplitude, duration) {
    if (!(amplitude > 0) || !(duration > 0)) {
      return;
    }
    shakeAmp = amplitude;
    shakeDur = duration;
    shakeStart = performance.now() / 1000;
  }

  /**
   * Position the camera for the current aspect ratio. The cannon (z = -1)
   * and fort (z ~ -0.5) sit in the lower ~15% of the screen with the keep
   * (z = 60) near the top. When the canvas is portrait (aspect < 1) the FOV
   * widens and the camera pulls back so the lane stays usable.
   *
   * @param {number} aspect Canvas width / height.
   */
  function layoutCamera(aspect) {
    const narrow = Math.min(aspect, 1);
    if (aspect >= 1) {
      camera.fov = BASE_FOV;
      camera.position.set(0, 13, -13);
    } else {
      // Portrait: widen the FOV and pull back/up so the cannon stays visible.
      camera.fov = Math.min(82, BASE_FOV / Math.max(aspect, 0.5));
      const pull = 1 - narrow;
      camera.position.set(0, 13 + pull * 5, -13 - pull * 9);
    }
    camera.aspect = aspect;
    camera.lookAt(0, -3, 24);
    camera.updateProjectionMatrix();
    basePos.copy(camera.position);
  }

  /** Re-read the canvas client size and fit the renderer + camera to it. */
  function resize() {
    const w = canvas.clientWidth || window.innerWidth || 1;
    const h = canvas.clientHeight || window.innerHeight || 1;
    renderer.setSize(w, h, false);
    layoutCamera(w / h);
  }

  /** Window resize listener (removed in dispose). */
  function onWindowResize() {
    resize();
  }
  window.addEventListener('resize', onWindowResize);

  resize();

  return {
    renderer,
    scene,
    camera,
    shake,
    render() {
      // Restore the base position first so offsets never accumulate.
      camera.position.copy(basePos);
      if (shakeDur > 0) {
        const elapsed = performance.now() / 1000 - shakeStart;
        if (elapsed >= 0 && elapsed < shakeDur) {
          const k = 1 - elapsed / shakeDur;
          const s = shakeAmp * k;
          camera.position.x += (Math.random() * 2 - 1) * s;
          camera.position.y += (Math.random() * 2 - 1) * s;
        } else if (elapsed >= shakeDur) {
          shakeDur = 0;
          shakeAmp = 0;
        }
      }
      renderer.render(scene, camera);
      // Put the camera back at rest so the pointer ray (read between frames)
      // never sees the shake offset.
      camera.position.copy(basePos);
    },
    resize,
    dispose() {
      window.removeEventListener('resize', onWindowResize);
      // Mesh cleanup stays with the modules that created the meshes
      // (buildWorld/dispose, createGateViews/dispose); only the renderer,
      // which this module owns, is disposed here.
      renderer.dispose();
    },
  };
}
