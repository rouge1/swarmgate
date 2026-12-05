/**
 * Renderer, camera, lights, resize and pixel-ratio cap.
 * Owner: T4.
 */
import * as THREE from 'three';
import { LANE_LENGTH } from '../contracts.js';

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
  scene.fog = new THREE.Fog(SKY_COLOR, 55, 150);

  const camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.1, 300);

  // Bright toy-like lighting: soft sky fill + one warm-ish key light.
  const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x8aa864, 0.9);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xfff6e8, 1.6);
  dir.position.set(6, 14, -4);
  scene.add(dir);

  /**
   * Position the camera for the current aspect ratio.
   *
   * @param {number} aspect Canvas width / height.
   */
  function layoutCamera(aspect) {
    const narrow = Math.min(aspect, 1);
    if (aspect >= 1) {
      camera.fov = BASE_FOV;
      camera.position.set(0, 11, -9);
    } else {
      // Portrait: widen the FOV and pull back/up so x +/-6 stays visible.
      camera.fov = Math.min(82, BASE_FOV / Math.max(aspect, 0.5));
      const pull = 1 - narrow;
      camera.position.set(0, 11 + pull * 5, -9 - pull * 9);
    }
    camera.aspect = aspect;
    camera.lookAt(0, 0.5, LANE_LENGTH / 2 - 2);
    camera.updateProjectionMatrix();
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
    render() {
      renderer.render(scene, camera);
    },
    resize,
    dispose() {
      window.removeEventListener('resize', onWindowResize);
      scene.traverse((obj) => {
        if (obj.isMesh) {
          if (obj.geometry && obj.geometry.dispose) obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m && m.dispose) m.dispose();
          }
        }
      });
      renderer.dispose();
    },
  };
}
