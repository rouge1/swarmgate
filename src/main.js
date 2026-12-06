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
  startGame();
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

// ---------------------------------------------------------------------------
// M2 game wiring (no ?debug): level select → play → end screen → retry/next.
// ---------------------------------------------------------------------------
import { TEAM } from './contracts.js';
import { ASSET_URLS, preloadAll } from './render/assets.js';
import { createScene } from './render/scene.js';
import { createPointerInput } from './input/pointer.js';
import { createHud } from './ui/hud.js';
import { createAudio } from './fx/audio.js';
import { createParticles } from './fx/particles.js';
import { createFloaters } from './fx/floaters.js';
import { stepSim } from './sim/sim.js';
import { createLoop } from './game/loop.js';
import { createSession } from './game/session.js';
import { createFxRouter } from './game/fxRouter.js';
import { MAX_LEVEL } from './game/maxLevel.js';
import {
  coinsFor,
  loadProgress,
  menuData,
  recordWin,
} from './game/progress.js';

/**
 * Boot the game: preload, construct in dependency order, wire HUD events,
 * show the menu and start the single rAF loop.
 */
async function startGame() {
  // Construction order (matters): scene → input → hud → audio → fx.
  const sceneHandle = createScene(canvas);
  const input = createPointerInput(canvas, sceneHandle.camera);

  hudRoot.textContent = 'Loading…';
  let assets;
  try {
    assets = await preloadAll(Object.values(ASSET_URLS));
  } catch (err) {
    console.warn('[swarmgate] asset preload failed, using fallbacks');
    assets = new Map();
  }

  const hud = createHud(hudRoot);
  const audio = createAudio();
  const particles = createParticles(sceneHandle.scene, assets);
  const floaters = createFloaters(sceneHandle.scene);

  // iOS unlock: first gesture on the canvas, plus the first HUD button click.
  input.onFirstGesture(() => {
    audio.unlock();
  });
  hudRoot.addEventListener(
    'click',
    () => {
      audio.unlock();
    },
    { once: true },
  );

  const progress = loadProgress();
  const session = createSession(sceneHandle.scene, assets);
  const router = createFxRouter(audio, particles, floaters, sceneHandle);
  // Attempt counts per level id, for `seed = levelId * 1000 + attempt`.
  const attempts = Object.create(null);
  let currentLevelId = 0;
  let screen = 'menu';
  let tRender = 0;

  /**
   * Show the level menu, disposing any live session first.
   */
  function showMenu() {
    session.dispose();
    router.reset(null);
    loop.setPaused(false);
    screen = 'menu';
    hud.show('menu', menuData(progress));
  }

  /**
   * Start (or restart) a level.
   *
   * @param {number} levelId Level id (1-based).
   */
  function startLevel(levelId) {
    const attempt = attempts[levelId] | 0;
    attempts[levelId] = attempt + 1;
    const sim = session.play(levelId, attempt);
    if (sim === null) {
      showMenu();
      return;
    }
    currentLevelId = levelId;
    router.reset(sim.state.gates);
    loop.setPaused(false);
    screen = 'play';
    hud.show('play');
  }

  /**
   * Pause stepping (rendering continues). Only valid while playing.
   */
  function pauseGame() {
    if (screen !== 'play') {
      return;
    }
    loop.setPaused(true);
    screen = 'pause';
    hud.show('pause');
  }

  /**
   * Resume stepping after a pause.
   */
  function resumeGame() {
    if (screen !== 'pause') {
      return;
    }
    loop.setPaused(false);
    screen = 'play';
    hud.show('play');
  }

  // End of level: bank wins, then show the end screen. Fired by the router
  // ~1.2 s after the won/lost event so the final explosions read first.
  router.setOnEnd((won, stars) => {
    if (screen !== 'play') {
      return;
    }
    const sim = session.sim;
    const peak = sim !== null ? sim.state.stats.peakPlayerCount : 0;
    const coins = coinsFor(stars, peak);
    if (won) {
      recordWin(progress, currentLevelId, stars, peak);
    }
    screen = 'end';
    hud.show('end', { won, stars, coins, levelId: currentLevelId });
  });

  hud.on('play', (levelId) => {
    startLevel(levelId);
  });
  hud.on('retry', () => {
    if (currentLevelId > 0) {
      startLevel(currentLevelId);
    }
  });
  hud.on('next', () => {
    if (currentLevelId >= MAX_LEVEL) {
      showMenu();
    } else {
      startLevel(currentLevelId + 1);
    }
  });
  hud.on('surge', () => {
    input.requestSurge();
  });
  hud.on('pause', pauseGame);
  hud.on('resume', resumeGame);

  // Auto-pause when the tab hides mid-level.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pauseGame();
    }
  });

  // ?stats=1 dev overlay: FPS, steps, unit counts, draw calls, triangles.
  let statsEl = null;
  let statsTick = 0;
  if (params.get('stats') === '1') {
    statsEl = document.createElement('div');
    statsEl.style.cssText =
      'position:fixed;left:8px;bottom:36px;z-index:99;pointer-events:none;' +
      'font:11px/1.5 monospace;color:#fff;background:rgba(0,0,0,0.55);' +
      'padding:4px 8px;border-radius:4px;white-space:pre';
    document.body.appendChild(statsEl);
  }

  /**
   * Refresh the dev overlay ~4x per second (not every frame).
   *
   * @param {object|null} sim Current sim, if any.
   */
  function updateStatsOverlay(sim) {
    if (statsEl === null) {
      return;
    }
    statsTick++;
    if (statsTick % 15 !== 0) {
      return;
    }
    let players = 0;
    let enemies = 0;
    if (sim !== null) {
      const u = sim.state.units;
      for (let i = 0; i < u.count; i++) {
        if (u.hp[i] <= 0) {
          continue;
        }
        if (u.team[i] === TEAM.PLAYER) {
          players++;
        } else {
          enemies++;
        }
      }
    }
    const info = sceneHandle.renderer.info;
    statsEl.textContent =
      'fps ' + Math.round(loop.stats.fps) +
      ' steps ' + loop.stats.steps +
      ' P ' + players + ' E ' + enemies +
      ' calls ' + info.render.calls +
      ' tris ' + info.render.triangles;
  }

  const loop = createLoop({
    input,
    step(stepInput) {
      const sim = session.sim;
      if (sim !== null) {
        stepSim(sim, stepInput);
      }
    },
    sync(frameDt) {
      const sim = session.sim;
      const paused = loop.isPaused();
      const fxDt = paused ? 0 : frameDt;
      if (!paused) {
        tRender += frameDt;
      }
      if (sim !== null) {
        // Drain events first, then mirror state into every view.
        const evs = sim.events;
        for (let i = 0; i < evs.length; i++) {
          router.route(evs[i], sim.state);
        }
        evs.length = 0;
        router.update(fxDt);
        const state = sim.state;
        if (session.world !== null) {
          session.world.update(state, tRender);
        }
        if (session.crowd !== null) {
          session.crowd.sync(state.units, tRender);
        }
        if (session.giants !== null) {
          session.giants.sync(state.units, tRender, fxDt);
        }
        if (session.gateViews !== null) {
          session.gateViews.sync(state.gates, tRender);
        }
        particles.update(fxDt);
        floaters.update(fxDt);
        hud.update(state);
      } else {
        router.update(0);
        particles.update(0);
        floaters.update(0);
      }
      sceneHandle.render();
      updateStatsOverlay(sim);
    },
  });

  hud.show('menu', menuData(progress));
  loop.start();
}
