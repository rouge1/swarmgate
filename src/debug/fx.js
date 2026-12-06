/**
 * FX debug page: open with ?debug=fx.
 * Owner: T8.
 *
 * Minimal renderer + camera + ground plane with a toolbar: one button per
 * sound name, one per particle kind, three floaters ("+10" green, "x2"
 * cyan, "-5" red) and a "storm" button (30 random bursts + floaters).
 * The first click unlocks audio. Shows estimated live particle/floater
 * counts and renderer draw calls.
 */
import * as THREE from 'three';
import { LANE_HALF_WIDTH, LANE_LENGTH } from '../contracts.js';
import { createAudio } from '../fx/audio.js';
import { createParticles } from '../fx/particles.js';
import { createFloaters } from '../fx/floaters.js';

/** Sound buttons in toolbar order. */
const SOUND_BUTTONS = ['fire', 'gate', 'clash', 'keepHit', 'win', 'lose'];

/** Gate deltas cycled by the gate button (last one is negative = bonk). */
const GATE_DELTAS = [8, 3, -5, 12];

/** Particle kinds in toolbar order. */
const BURST_BUTTONS = ['smoke', 'spark', 'star'];

/** Lifetimes must match src/fx/particles.js KIND_LIFE (for the estimate). */
const PARTICLE_LIFE = { smoke: 0.8, spark: 0.4, star: 0.7 };

/** Must match src/fx/floaters.js LIFE (for the estimate). */
const FLOATER_LIFE = 0.8;

/** Floater styles in toolbar order: label + color. */
const FLOATER_BUTTONS = [
  { text: '+10', color: '#69f05e' },
  { text: '×2', color: '#54e0ff' },
  { text: '−5', color: '#ff5a5a' },
];

/**
 * Drop expired timestamps in place (swap-with-last compaction).
 *
 * @param {number[]} arr Expiry timestamps (seconds, performance clock).
 * @param {number} now Current time in seconds.
 */
function prune(arr, now) {
  for (let i = arr.length - 1; i >= 0; i--) {
    if (arr[i] <= now) {
      arr[i] = arr[arr.length - 1];
      arr.pop();
    }
  }
}

/**
 * Show the fx debug page.
 *
 * @param {{ canvas: HTMLCanvasElement, hudRoot: HTMLElement,
 *   params: URLSearchParams }} ctx Debug page context.
 */
export default async function fxDebug(ctx) {
  const { canvas, hudRoot, params } = ctx;
  void params;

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
  camera.position.set(0, 10, -6);
  camera.lookAt(0, 1, 14);

  const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x2a2118, 1.0);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 1.2);
  dir.position.set(5, 10, -3);
  scene.add(dir);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(LANE_HALF_WIDTH * 2, LANE_LENGTH),
    new THREE.MeshStandardMaterial({ color: 0x3f7a4e }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, LANE_LENGTH / 2);
  scene.add(ground);

  const audio = createAudio();
  const particles = createParticles(scene, new Map());
  const floaters = createFloaters(scene);

  // Estimated live counts: expiry timestamps recorded on spawn, pruned
  // every frame. Slightly over-counts when a pool is exhausted (debug only).
  const particleExpiries = [];
  const floaterExpiries = [];
  const nowSec = () => performance.now() / 1000;

  hudRoot.innerHTML = '';

  const info = document.createElement('div');
  info.style.cssText =
    'position:absolute;top:8px;left:8px;font:12px/1.5 monospace;' +
    'color:#fff;background:rgba(0,0,0,0.55);padding:6px 8px;border-radius:6px;' +
    'pointer-events:none;white-space:pre;';
  info.textContent = 'loading…';
  hudRoot.appendChild(info);

  const toolbar = document.createElement('div');
  toolbar.style.cssText =
    'position:absolute;left:50%;bottom:12px;transform:translateX(-50%);' +
    'display:flex;gap:6px;flex-wrap:wrap;justify-content:center;' +
    'max-width:96vw;pointer-events:none;';
  hudRoot.appendChild(toolbar);

  /**
   * Add one toolbar button.
   *
   * @param {string} label Button text.
   * @param {string} title Tooltip text.
   * @param {() => void} onClick Click handler.
   */
  function addButton(label, title, onClick) {
    const b = document.createElement('button');
    b.textContent = label;
    b.title = title;
    b.style.cssText =
      'pointer-events:auto;min-width:44px;min-height:44px;padding:10px 12px;' +
      'font:600 13px system-ui,sans-serif;color:#fff;' +
      'background:rgba(20,28,44,0.9);border:1px solid rgba(255,255,255,0.25);' +
      'border-radius:8px;cursor:pointer;';
    b.addEventListener('click', onClick);
    toolbar.appendChild(b);
    return b;
  }

  // First click anywhere on the toolbar unlocks audio (iOS gesture).
  toolbar.addEventListener('pointerdown', () => {
    audio.unlock();
  });

  /**
   * Burst one kind at a random demo spot and record the estimate.
   *
   * @param {'smoke'|'spark'|'star'} kind Particle kind.
   * @param {number} [n] Particle count (random 4-11 when omitted).
   */
  function randomBurst(kind, n) {
    const count =
      n === undefined ? 4 + ((Math.random() * 8) | 0) : n;
    const x = (Math.random() * 2 - 1) * (LANE_HALF_WIDTH - 1);
    const y = 0.5 + Math.random() * 2;
    const z = 6 + Math.random() * 14;
    particles.burst(kind, x, y, z, count);
    const expiry = nowSec() + PARTICLE_LIFE[kind];
    for (let i = 0; i < count; i++) {
      particleExpiries.push(expiry);
    }
  }

  /**
   * Spawn one floater at a random demo spot and record the estimate.
   *
   * @param {string} text Floater text.
   * @param {string} color CSS fill color.
   */
  function randomFloater(text, color) {
    const x = (Math.random() * 2 - 1) * (LANE_HALF_WIDTH - 1);
    const y = 1 + Math.random() * 2;
    const z = 6 + Math.random() * 14;
    floaters.spawn(text, x, y, z, color);
    floaterExpiries.push(nowSec() + FLOATER_LIFE);
  }

  let gateIdx = 0;
  for (const name of SOUND_BUTTONS) {
    addButton(name, `play ${name}`, () => {
      audio.unlock();
      if (name === 'gate') {
        const delta = GATE_DELTAS[gateIdx % GATE_DELTAS.length];
        gateIdx++;
        audio.play('gate', { delta });
      } else {
        audio.play(name);
      }
    });
  }
  for (const kind of BURST_BUTTONS) {
    addButton(kind, `burst ${kind}`, () => {
      randomBurst(kind, 12);
    });
  }
  for (const f of FLOATER_BUTTONS) {
    addButton(f.text, `floater ${f.text}`, () => {
      randomFloater(f.text, f.color);
    });
  }
  addButton('storm', '30 random bursts + floaters', () => {
    for (let i = 0; i < 30; i++) {
      const kind = BURST_BUTTONS[(Math.random() * BURST_BUTTONS.length) | 0];
      randomBurst(kind);
    }
    for (let i = 0; i < 8; i++) {
      const f = FLOATER_BUTTONS[(Math.random() * FLOATER_BUTTONS.length) | 0];
      randomFloater(f.text, f.color);
    }
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const clock = new THREE.Clock();
  let fps = 60;
  let frame = 0;

  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (dt > 0) {
      fps += (1 / dt - fps) * 0.05;
    }
    particles.update(dt);
    floaters.update(dt);
    renderer.render(scene, camera);

    const now = nowSec();
    prune(particleExpiries, now);
    prune(floaterExpiries, now);

    frame++;
    if (frame % 10 === 0) {
      const calls = renderer.info.render.calls;
      info.textContent =
        `fx | particles ~${particleExpiries.length} | ` +
        `floaters ~${floaterExpiries.length}\n` +
        `draw calls: ${calls} | fps ${fps.toFixed(0)} | frames ${frame}`;
    }
  });
}
