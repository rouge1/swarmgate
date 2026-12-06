/**
 * Input debug page: open with ?debug=input.
 * Owner: T6.
 *
 * Minimal three.js scene (own renderer, lane, cannon box) driven by
 * createPointerInput. The box follows aimX at z = CANNON_Z and turns red
 * while firing; hudRoot shows aimX / firing / surge counts and flashes
 * "SURGE" for a moment whenever a surge fires.
 */
import * as THREE from 'three';
import { CANNON_Z, LANE_HALF_WIDTH, LANE_LENGTH } from '../contracts.js';
import { createPointerInput } from '../input/pointer.js';

const BOX_NORMAL = 0x2ec4b6;
const BOX_FIRING = 0xe4572e;
const SURGE_FLASH_SECONDS = 0.6;

/**
 * Show the input debug page.
 *
 * @param {{ canvas: HTMLCanvasElement, hudRoot: HTMLElement,
 *   params: URLSearchParams }} ctx Debug page context.
 */
export default async function inputDebug(ctx) {
  const { canvas, hudRoot } = ctx;
  void ctx.params;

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
  camera.position.set(0, 11, -9);
  camera.lookAt(0, 0, LANE_LENGTH / 2);

  const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x2a2118, 1.0);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 1.2);
  dir.position.set(5, 10, -3);
  scene.add(dir);

  // 12 x 60 lane from the fort line to the keep.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(LANE_HALF_WIDTH * 2, LANE_LENGTH),
    new THREE.MeshStandardMaterial({ color: 0x3f7a4e }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, LANE_LENGTH / 2);
  scene.add(ground);

  // Cannon box driven by aimX.
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 1.4, 1.4),
    new THREE.MeshStandardMaterial({ color: BOX_NORMAL }),
  );
  box.position.set(0, 0.7, CANNON_Z);
  scene.add(box);

  const input = createPointerInput(canvas, camera);

  hudRoot.innerHTML = '';
  const panel = document.createElement('div');
  panel.style.cssText =
    'position:absolute;top:8px;left:8px;font:12px/1.6 monospace;' +
    'color:#fff;background:rgba(0,0,0,0.6);padding:6px 8px;border-radius:6px;' +
    'pointer-events:none;white-space:pre;';
  panel.textContent = 'loading…';
  hudRoot.appendChild(panel);

  const surgeBanner = document.createElement('div');
  surgeBanner.style.cssText =
    'position:absolute;top:20%;left:50%;transform:translateX(-50%);' +
    'font:700 28px/1.2 system-ui,sans-serif;color:#ffd23f;' +
    'background:rgba(0,0,0,0.55);padding:8px 16px;border-radius:10px;' +
    'pointer-events:none;display:none;';
  surgeBanner.textContent = 'SURGE';
  hudRoot.appendChild(surgeBanner);

  const gestureLine = document.createElement('div');
  gestureLine.style.cssText =
    'position:absolute;bottom:8px;left:8px;font:11px/1.5 monospace;' +
    'color:#fff;background:rgba(0,0,0,0.55);padding:4px 8px;border-radius:6px;' +
    'pointer-events:none;';
  gestureLine.textContent =
    'drag = aim + fire | ←/→ or A/D = aim | Space = fire | S = surge';
  hudRoot.appendChild(gestureLine);

  input.onFirstGesture(() => {
    gestureLine.textContent = 'first gesture seen (audio unlocked)';
  });

  let surgeCount = 0;
  let lastSurgeAt = -Infinity;

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  renderer.setAnimationLoop(() => {
    // Exactly one getInput() call per frame.
    const state = input.getInput();
    const now = performance.now() / 1000;

    box.position.x = state.aimX;
    box.material.color.setHex(state.firing ? BOX_FIRING : BOX_NORMAL);

    if (state.surge) {
      surgeCount += 1;
      lastSurgeAt = now;
    }
    const flashing = now - lastSurgeAt < SURGE_FLASH_SECONDS;
    surgeBanner.style.display = flashing ? 'block' : 'none';

    panel.textContent =
      `debug: input\n` +
      `aimX: ${state.aimX.toFixed(2)}\n` +
      `firing: ${state.firing}\n` +
      `surge: ${state.surge} (count ${surgeCount})`;

    renderer.render(scene, camera);
  });
}
