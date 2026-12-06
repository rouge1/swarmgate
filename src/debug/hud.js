/**
 * HUD debug page: open with ?debug=hud[&screen=menu|play|pause|end|lost].
 * Owner: T7.
 *
 * Creates the real HUD on hudRoot, drives hud.update() with a fake animated
 * sim state (unit count, HP bars and surge all move), and adds a small
 * toolbar to switch between menu / play / pause / end-won / end-lost.
 * Every HUD event is logged to the console and to a small on-screen log.
 */
import { createHud } from '../ui/hud.js';
import { createUnits, compactUnits, killUnit, spawnUnit } from '../sim/units.js';
import { SURGE_COST, TEAM, UTYPE } from '../contracts.js';

/** Unit capacity for the fake store (small: this page needs no perf test). */
const FAKE_CAPACITY = 320;

/** Fort/keep maxima for the fake state. */
const FAKE_FORT_MAX = 60;
const FAKE_KEEP_MAX = 120;

/**
 * Count live player units the same way hud.update() does.
 *
 * @param {import('../contracts.js').Units} units Fake store.
 * @returns {number} Live player count.
 */
function countPlayers(units) {
  let n = 0;
  for (let i = 0; i < units.count; i++) {
    if (units.team[i] === TEAM.PLAYER && units.hp[i] > 0) {
      n++;
    }
  }
  return n;
}

/**
 * Show the HUD debug page.
 *
 * @param {{ canvas: HTMLCanvasElement, hudRoot: HTMLElement,
 *   params: URLSearchParams }} ctx Debug page context.
 */
export default async function hudDebug(ctx) {
  const { hudRoot, params } = ctx;

  hudRoot.innerHTML = '';
  const hud = createHud(hudRoot);

  // Fake unit store: a block of player grunts plus a few enemies.
  const units = createUnits(FAKE_CAPACITY);
  for (let i = 0; i < 90; i++) {
    spawnUnit(units, TEAM.PLAYER, UTYPE.GRUNT, (i % 12) - 5.5, 4 + (i / 12) * 0.8);
  }
  for (let i = 0; i < 24; i++) {
    spawnUnit(units, TEAM.ENEMY, UTYPE.GRUNT, (i % 8) - 3.5, 50 + (i / 8) * 0.8);
  }

  // On-screen event log (bottom-left, above the play hint).
  const log = document.createElement('div');
  log.style.cssText =
    'position:absolute;left:8px;bottom:36px;max-width:min(70vw, 320px);' +
    'max-height:32%;overflow:hidden;pointer-events:none;' +
    'font:11px/1.5 monospace;color:#fff;background:rgba(0,0,0,0.6);' +
    'padding:6px 8px;border-radius:6px;white-space:pre-wrap;';
  log.textContent = 'hud events appear here';
  hudRoot.appendChild(log);

  let loggedOnce = false;
  /**
   * Record a HUD event on screen and in the console.
   *
   * @param {string} evt Event name.
   * @param {number} [arg] Optional payload.
   */
  function report(evt, arg) {
    // eslint-disable-next-line no-console
    console.log('[debug/hud]', evt, arg);
    if (!loggedOnce) {
      loggedOnce = true;
      log.textContent = '';
    }
    const line = document.createElement('div');
    line.textContent = arg === undefined ? `event: ${evt}` : `event: ${evt} ${arg}`;
    log.appendChild(line);
    while (log.childNodes.length > 8) {
      log.removeChild(log.firstChild);
    }
  }
  for (const evt of ['play', 'retry', 'next', 'surge', 'pause', 'resume']) {
    hud.on(evt, (arg) => report(evt, arg));
  }

  // Toolbar (top-centre) to switch screens. It must opt back into
  // pointer-events because #hud disables them for canvas drags.
  const toolbar = document.createElement('div');
  toolbar.style.cssText =
    'position:absolute;top:8px;left:50%;transform:translateX(-50%);' +
    'display:flex;gap:6px;flex-wrap:wrap;justify-content:center;' +
    'pointer-events:auto;z-index:10;';
  hudRoot.appendChild(toolbar);

  /**
   * Add one toolbar button.
   *
   * @param {string} label Button label.
   * @param {() => void} fn Click handler.
   */
  function addTool(label, fn) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.style.cssText =
      'min-height:44px;padding:6px 12px;border-radius:10px;cursor:pointer;' +
      'border:2px solid #141820;background:#fff8e7;color:#23262e;' +
      'font:600 13px/1.2 system-ui,sans-serif;';
    b.addEventListener('click', fn);
    toolbar.appendChild(b);
  }

  addTool('menu', () =>
    hud.show('menu', {
      unlocked: 6,
      stars: { 1: 3, 2: 3, 3: 2, 4: 2, 5: 1, 6: 0 },
    }),
  );
  addTool('play', () => hud.show('play'));
  addTool('pause', () => hud.show('pause'));
  addTool('end-won', () =>
    hud.show('end', { won: true, stars: 2, coins: 120, levelId: 3 }),
  );
  addTool('end-lost', () =>
    hud.show('end', { won: false, stars: 0, coins: 20, levelId: 3 }),
  );

  const first = params.get('screen');
  if (first === 'menu') {
    hud.show('menu', {
      unlocked: 6,
      stars: { 1: 3, 2: 3, 3: 2, 4: 2, 5: 1, 6: 0 },
    });
  } else if (first === 'pause') {
    hud.show('pause');
  } else if (first === 'end') {
    hud.show('end', { won: true, stars: 3, coins: 150, levelId: 3 });
  } else if (first === 'lost') {
    hud.show('end', { won: false, stars: 0, coins: 20, levelId: 3 });
  } else {
    hud.show('play');
  }

  // Fake animated state: the swarm breathes, both HP bars drift and the
  // surge meter fills past full so the ready glow cycles on and off.
  const state = {
    time: 0,
    units,
    gates: [],
    cannonX: 0,
    fortHp: FAKE_FORT_MAX,
    fortHpMax: FAKE_FORT_MAX,
    keepHp: FAKE_KEEP_MAX,
    keepHpMax: FAKE_KEEP_MAX,
    surge: 0,
    status: 'playing',
    stats: { fired: 0, peakPlayerCount: 0 },
  };

  let raf = 0;
  const start = performance.now();
  function frame(now) {
    const t = (now - start) / 1000;
    state.time = t;

    // Breathe the player count between ~20 and ~130 by spawning/killing
    // a few units per frame toward the moving target.
    const target = Math.round(75 + 55 * Math.sin(t * 0.7));
    const alive = countPlayers(units);
    if (alive < target) {
      const add = Math.min(3, target - alive);
      for (let k = 0; k < add; k++) {
        spawnUnit(
          units,
          TEAM.PLAYER,
          UTYPE.GRUNT,
          Math.sin(t * 2 + alive + k) * 5,
          2 + ((alive + k) % 20) * 0.5,
        );
      }
    } else if (alive > target) {
      let kill = Math.min(3, alive - target);
      for (let i = units.count - 1; i >= 0 && kill > 0; i--) {
        if (units.team[i] === TEAM.PLAYER && units.hp[i] > 0) {
          killUnit(units, i);
          kill--;
        }
      }
      // Pack the store in place (no allocation) so count tracks the living.
      compactUnits(units);
    }

    state.fortHp =
      FAKE_FORT_MAX - Math.round(((1 + Math.sin(t * 0.5)) / 2) * FAKE_FORT_MAX * 0.6);
    state.keepHp =
      FAKE_KEEP_MAX - Math.round(((1 + Math.sin(t * 0.23 + 1)) / 2) * FAKE_KEEP_MAX * 0.8);
    state.surge = (t * 12) % (SURGE_COST * 1.25);
    state.stats.fired = Math.round(t * 6);
    state.stats.peakPlayerCount = Math.max(state.stats.peakPlayerCount, alive);

    hud.update(state);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  void raf;
}
