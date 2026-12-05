/**
 * Example debug page: spinning boxes. Open with ?debug=boxes.
 * Owner: M0. Debug pages receive { canvas, hudRoot, params }.
 */
import * as THREE from 'three';

/**
 * Show three spinning boxes over a lane-sized plane.
 *
 * @param {{ canvas: HTMLCanvasElement, hudRoot: HTMLElement,
 *   params: URLSearchParams }} ctx Debug page context.
 */
export default async function boxesDebug(ctx) {
  const { canvas, hudRoot } = ctx;
  hudRoot.textContent = 'debug page: boxes (spinning placeholder boxes)';

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x141a26);

  const camera = new THREE.PerspectiveCamera(
    55,
    window.innerWidth / window.innerHeight,
    0.1,
    300,
  );
  camera.position.set(0, 8, -8);
  camera.lookAt(0, 1, 6);

  const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x2a2118, 1.0);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 1.2);
  dir.position.set(5, 10, -3);
  scene.add(dir);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 60),
    new THREE.MeshStandardMaterial({ color: 0x2c3e50 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, 30);
  scene.add(ground);

  const colors = [0x2ec4b6, 0xe4572e, 0xf3a712];
  const boxes = colors.map((color, i) => {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.5, 1.5),
      new THREE.MeshStandardMaterial({ color }),
    );
    mesh.position.set((i - 1) * 3, 1.2, 8 + i * 3);
    scene.add(mesh);
    return mesh;
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const t = clock.getElapsedTime();
    for (let i = 0; i < boxes.length; i++) {
      boxes[i].rotation.x = t * (0.6 + i * 0.25);
      boxes[i].rotation.y = t * (0.8 - i * 0.15);
    }
    renderer.render(scene, camera);
  });
}
