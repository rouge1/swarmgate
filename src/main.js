/**
 * Wiring only (owner: integration task, M2).
 * M0: ?debug=<name> dispatcher plus a placeholder three.js scene.
 */
import * as THREE from 'three';
import { CANNON_Z, LANE_HALF_WIDTH, LANE_LENGTH } from './contracts.js';

const canvas = document.getElementById('game');
const hudRoot = document.getElementById('hud');
const params = new URLSearchParams(window.location.search);
const debugName = params.get('debug');

if (debugName !== null && /^[a-z0-9-]+$/.test(debugName)) {
  let page = null;
  try {
    page = await import(`./debug/${debugName}.js`);
  } catch (err) {
    page = null;
  }
  if (page !== null && typeof page.default === 'function') {
    await page.default({ canvas, hudRoot, params });
  } else {
    hudRoot.textContent =
      `Unknown debug page "${debugName}". ` +
      'Add src/debug/<name>.js exporting a default function to enable it.';
  }
} else if (debugName !== null) {
  hudRoot.textContent =
    `Invalid debug page name "${debugName}". ` +
    'Names must match ^[a-z0-9-]+$. Showing the placeholder scene instead.';
  startPlaceholder();
} else {
  startPlaceholder();
}

/**
 * Placeholder scene: lane-sized ground plane, a teal cannon box and an
 * orange-red keep box, camera behind and above the cannon looking uphill.
 */
function startPlaceholder() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x10141c);

  const camera = new THREE.PerspectiveCamera(
    55,
    window.innerWidth / window.innerHeight,
    0.1,
    300,
  );
  camera.position.set(0, 11, -9);
  camera.lookAt(0, 0, LANE_LENGTH / 2);

  const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x2a2118, 0.9);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 1.4);
  dir.position.set(6, 14, -4);
  scene.add(dir);

  // Lane-sized ground plane: 12 x 60, from the fort line to the keep.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(LANE_HALF_WIDTH * 2, LANE_LENGTH),
    new THREE.MeshStandardMaterial({ color: 0x3f7a4e }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, LANE_LENGTH / 2);
  scene.add(ground);

  // Teal box at the cannon position.
  const cannon = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 1.4, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x2ec4b6 }),
  );
  cannon.position.set(0, 0.7, CANNON_Z);
  scene.add(cannon);

  // Orange-red box at the keep.
  const keep = new THREE.Mesh(
    new THREE.BoxGeometry(4, 5, 4),
    new THREE.MeshStandardMaterial({ color: 0xe4572e }),
  );
  keep.position.set(0, 2.5, LANE_LENGTH);
  scene.add(keep);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  renderer.setAnimationLoop(() => {
    renderer.render(scene, camera);
  });
}
