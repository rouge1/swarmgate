/**
 * Crowd debug page: open with ?debug=crowd[&n=3000].
 * Owner: T5.
 *
 * Self-contained: builds its own renderer, lane scene and fake unit traffic
 * (no sim import) and drives createCrowd + createGiants every frame.
 * ?n= sets the grunt count (default 3000); 3 player + 3 enemy giants are
 * added on top, clamped to MAX_UNITS.
 */
import * as THREE from 'three';
import { ASSET_URLS, preloadAll } from '../render/assets.js';
import { createCrowd } from '../render/crowd.js';
import { createGiants } from '../render/giants.js';
import { createUnits, spawnUnit } from '../sim/units.js';
import {
  LANE_HALF_WIDTH,
  LANE_LENGTH,
  MAX_UNITS,
  TEAM,
  UNIT_STATS,
  UTYPE,
} from '../contracts.js';

/** Grunt march speed for the fake traffic (matches UNIT_STATS). */
const GRUNT_SPEED = UNIT_STATS[UTYPE.GRUNT].speed;

/** Giant march speed for the fake traffic. */
const GIANT_SPEED = UNIT_STATS[UTYPE.GIANT].speed;

/**
 * Show MAX_UNITS-ish fake units marching up/down the lane.
 *
 * @param {{ canvas: HTMLCanvasElement, hudRoot: HTMLElement,
 *   params: URLSearchParams }} ctx Debug page context.
 */
export default async function crowdDebug(ctx) {
  const { canvas, hudRoot, params } = ctx;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);

  const camera = new THREE.PerspectiveCamera(
    55,
    window.innerWidth / window.innerHeight,
    0.1,
    300,
  );
  camera.position.set(0, 16, -10);
  camera.lookAt(0, 0, LANE_LENGTH / 2);

  const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x8aa864, 1.0);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xfff6e8, 1.6);
  dir.position.set(6, 14, -4);
  scene.add(dir);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(LANE_HALF_WIDTH * 2, LANE_LENGTH),
    new THREE.MeshStandardMaterial({ color: 0x3f7a4e }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, 0, LANE_LENGTH / 2);
  scene.add(ground);

  // Preload the knight for giants; a failure only disables giants.
  let assets = new Map();
  try {
    assets = await preloadAll([ASSET_URLS.knight]);
  } catch (err) {
    console.warn('[debug/crowd] knight preload failed:', err);
    assets = new Map();
  }

  const crowd = createCrowd(scene, assets);
  const giants = createGiants(scene, assets);

  // Fake traffic: ?n= grunts split by team + 3 giants per team.
  const requested = Number.parseInt(params.get('n') ?? '3000', 10);
  const gruntCount = Math.max(
    0,
    Math.min(
      Number.isFinite(requested) ? requested : 3000,
      MAX_UNITS - 6,
    ),
  );
  const units = createUnits(MAX_UNITS);
  const half = Math.floor(gruntCount / 2);
  for (let i = 0; i < half; i++) {
    spawnUnit(
      units,
      TEAM.PLAYER,
      UTYPE.GRUNT,
      (Math.random() * 2 - 1) * (LANE_HALF_WIDTH - 0.5),
      Math.random() * 10,
    );
  }
  for (let i = half; i < gruntCount; i++) {
    spawnUnit(
      units,
      TEAM.ENEMY,
      UTYPE.GRUNT,
      (Math.random() * 2 - 1) * (LANE_HALF_WIDTH - 0.5),
      LANE_LENGTH - Math.random() * 10,
    );
  }
  for (let g = 0; g < 3; g++) {
    spawnUnit(
      units,
      TEAM.PLAYER,
      UTYPE.GIANT,
      -3 + g * 3,
      2 + g,
    );
    spawnUnit(
      units,
      TEAM.ENEMY,
      UTYPE.GIANT,
      -3 + g * 3,
      LANE_LENGTH - 2 - g,
    );
  }

  hudRoot.style.position = 'absolute';
  hudRoot.style.top = '8px';
  hudRoot.style.left = '8px';
  hudRoot.style.font = '12px/1.5 monospace';
  hudRoot.style.color = '#fff';
  hudRoot.style.background = 'rgba(0, 0, 0, 0.55)';
  hudRoot.style.padding = '4px 8px';
  hudRoot.style.borderRadius = '4px';
  hudRoot.style.pointerEvents = 'none';

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const timer = new THREE.Timer();
  let fps = 60;
  let frame = 0;

  renderer.setAnimationLoop(() => {
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.05);
    const t = timer.getElapsed();
    if (dt > 0) {
      fps += (1 / dt - fps) * 0.05;
    }

    // March both teams toward each other; wrap around at the lane ends.
    const n = units.count;
    for (let i = 0; i < n; i++) {
      const speed = units.type[i] === UTYPE.GIANT ? GIANT_SPEED : GRUNT_SPEED;
      if (units.team[i] === TEAM.PLAYER) {
        units.z[i] += speed * dt;
        if (units.z[i] > LANE_LENGTH) {
          units.z[i] -= LANE_LENGTH;
        }
      } else {
        units.z[i] -= speed * dt;
        if (units.z[i] < 0) {
          units.z[i] += LANE_LENGTH;
        }
      }
      units.prevZ[i] = units.z[i];
    }

    crowd.sync(units, t);
    giants.sync(units, t, dt);

    renderer.render(scene, camera);

    frame++;
    if (frame % 10 === 0) {
      hudRoot.textContent =
        `fps ${fps.toFixed(0)} | units ${units.count} | ` +
        `calls ${renderer.info.render.calls}`;
    }
  });
}
