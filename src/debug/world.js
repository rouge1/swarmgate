/**
 * Debug page: static world + gate visuals (?debug=world).
 * Owner: T4.
 *
 * Loads every asset, builds the sample level, then runs a render loop with a
 * sweeping cannon, oscillating gates and a draining wear-out ring. Shows the
 * draw-call count and FPS in hudRoot (top-left, small text).
 */
import { createScene } from '../render/scene.js';
import { buildWorld } from '../render/world.js';
import { createGateViews } from '../render/gates.js';
import { preloadAll, ASSET_URLS } from '../render/assets.js';
import { createGates, updateGates } from '../sim/gates.js';
import { ADD_RECHARGE } from '../contracts.js';
import { sampleLevel } from './sample-level.js';

/**
 * Show the debug world page.
 *
 * @param {{ canvas: HTMLCanvasElement, hudRoot: HTMLElement,
 *   params: URLSearchParams }} ctx Debug page context.
 */
export default async function worldDebug(ctx) {
  const { canvas, hudRoot, params } = ctx;
  void params;

  hudRoot.innerHTML = '';
  const info = document.createElement('div');
  info.style.cssText =
    'position:absolute;top:8px;left:8px;font:12px/1.5 monospace;' +
    'color:#fff;background:rgba(0,0,0,0.55);padding:6px 8px;border-radius:6px;' +
    'pointer-events:none;white-space:pre;';
  info.textContent = 'loading…';
  hudRoot.appendChild(info);

  let assets;
  try {
    assets = await preloadAll(Object.values(ASSET_URLS));
  } catch (err) {
    info.textContent = `asset load failed: ${err && err.message ? err.message : err}`;
    return;
  }

  const sceneHandle = createScene(canvas);
  const { renderer, scene } = sceneHandle;
  const world = buildWorld(scene, sampleLevel, assets);
  const gates = createGates(sampleLevel.gates);
  const views = createGateViews(scene, gates);

  // One-time mesh inventory for draw-call verification (see console).
  try {
    const byName = new Map();
    let meshes = 0;
    scene.traverse((obj) => {
      if (obj.isMesh) {
        meshes++;
        const key = obj.name || '(unnamed)';
        byName.set(key, (byName.get(key) || 0) + 1);
      }
    });
    console.log(
      '[debug/world] meshes:',
      meshes,
      Object.fromEntries(byName),
    );
  } catch (err) {
    // Logging only; never break the page.
  }

  const state = {
    cannonX: 0,
    keepHp: sampleLevel.keepHp,
    keepHpMax: sampleLevel.keepHp,
    fortHp: sampleLevel.fortHp,
    fortHpMax: sampleLevel.fortHp,
  };

  // The gate under test for wear-out / recharge visuals.
  const wearGate = gates.find((g) => typeof g.uses === 'number' && g.uses > 0) || null;
  const addGate = gates.find((g) => g.op === 'add') || null;
  const moving = gates.filter((g) => g.move);

  let frames = 0;
  let fps = 0;
  let lastMs = -1;
  let lastInfoMs = -1;
  // Fake keep damage so the shake triggers every few seconds.
  let lastChip = 0;

  renderer.setAnimationLoop((time) => {
    const nowMs = typeof time === 'number' ? time : performance.now();
    const t = nowMs / 1000;
    if (lastMs >= 0) {
      const dt = (nowMs - lastMs) / 1000;
      if (dt > 0) fps += (1 / dt - fps) * 0.05;
    }
    lastMs = nowMs;

    // Cannon sweeps left/right across the lane.
    state.cannonX = Math.sin(t * 0.5) * 5;

    // Runtime moving gates (updateGates is a T1 stub for now) + our own
    // motion here so movement is visible regardless.
    try {
      updateGates(gates, t);
    } catch (err) {
      // Stub; ignore.
    }
    for (const g of moving) {
      g.x = g.baseX + g.move.amp * Math.sin(t * g.move.speed);
    }

    // Fake wear-out: drain the ring, then reset (visible cycle).
    if (wearGate) {
      wearGate.processed = Math.floor(t * 8) % (wearGate.uses + 1);
    }
    // Fake add recharge oscillation so the ring visibly refills.
    if (addGate && addGate !== wearGate) {
      addGate.recharge = ADD_RECHARGE * ((t * 0.4) % 1);
    } else if (addGate) {
      addGate.recharge = ADD_RECHARGE * ((t * 0.15) % 1);
    }

    // Chip the keep every 5 s to demo the shake (loops back up at 1 hp).
    if (t - lastChip > 5) {
      lastChip = t;
      state.keepHp = state.keepHp > 10 ? state.keepHp - 10 : state.keepHpMax;
    }

    world.update(state, t);
    views.sync(gates, t);
    sceneHandle.render();

    frames++;
    if (nowMs - lastInfoMs > 250 || lastInfoMs < 0) {
      lastInfoMs = nowMs;
      const calls = renderer.info.render.calls;
      const tris = renderer.info.render.triangles;
      info.textContent =
        `debug: world (${sampleLevel.gates.length} gates, ${sampleLevel.props.length} props)\n` +
        `draw calls: ${calls} | tris: ${tris}\n` +
        `fps: ${fps.toFixed(0)} | frames: ${frames}`;
    }
  });
}
