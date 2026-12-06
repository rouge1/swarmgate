/**
 * DOM overlay: counts, HP bars, surge meter, menus and end screen.
 * Owner: T7.
 *
 * Plain DOM, built once in createHud(). update() only touches the DOM when a
 * displayed value changed and never rebuilds nodes, so it is safe to call
 * every frame.
 */
import './hud.css';
import { SURGE_COST, TEAM } from '../contracts.js';

/** HUD events with registered handlers (see createHud().on). */
const KNOWN_EVENTS = ['play', 'retry', 'next', 'surge', 'pause', 'resume'];

/** Hand-drawn inline SVG icon bodies (24x24 viewBox, currentColor). */
const ICONS = {
  // Seedling: stem plus two leaves.
  sprout:
    '<path d="M12 21v-7.5" fill="none" stroke="currentColor" ' +
    'stroke-width="2.4" stroke-linecap="round"/>' +
    '<path d="M12 13.5C12 10 9.4 7.2 4.5 7c.4 4.6 3 6.5 7.5 6.5z"/>' +
    '<path d="M12 11.5c0-3.5 2.6-6.3 7.5-6.5-.4 4.6-3 6.5-7.5 6.5z"/>',
  // Classic heart.
  heart:
    '<path d="M12 21C6.4 16.2 2.4 12.7 2.4 8.9 2.4 6.1 4.5 4 7.1 4 ' +
    'c1.9 0 3.7 1.1 4.9 3 1.2-1.9 3-3 4.9-3 2.6 0 4.7 2.1 4.7 4.9 ' +
    '0 3.8-4 7.3-9.6 12.1z"/>',
  // Castle tower with battlements and a door.
  tower:
    '<path d="M6.5 21v-9h-2V6.5h2.4v1.6h1.9V6.5h2.1v1.6h1.9V6.5h2.1v1.6h1.9V6.5h2V12h-2v9z"/>' +
    '<path d="M10.2 21v-3.2c0-1 1.4-1.7 1.8-2.6.4.9 1.8 1.6 1.8 2.6V21z" ' +
    'fill="#7a2f18"/>',
  // Five-point star.
  star:
    '<path d="M12 2.3l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.2-5.9 3.2 1.2-6.5L2.5 9.2l6.6-.9z"/>',
  // Coin: rim plus shine.
  coin:
    '<circle cx="12" cy="12" r="9.2"/>' +
    '<ellipse cx="9.2" cy="8.6" rx="3" ry="2" fill="#fff3c4" opacity="0.85"/>' +
    '<circle cx="12" cy="12" r="5" fill="none" stroke="#a86e00" stroke-width="1.8"/>',
  // Pause: two bars.
  pause:
    '<rect x="5.5" y="4" width="5" height="16" rx="1.6"/>' +
    '<rect x="13.5" y="4" width="5" height="16" rx="1.6"/>',
};

/**
 * Build an inline SVG icon string. Called only while building nodes, never
 * per frame.
 *
 * @param {string} name Icon name from ICONS.
 * @returns {string} SVG markup.
 */
function icon(name) {
  return (
    '<svg class="sg-svg" viewBox="0 0 24 24" aria-hidden="true">' +
    ICONS[name] +
    '</svg>'
  );
}

/**
 * Create one element with a class and append it to a parent.
 *
 * @param {string} tag Tag name.
 * @param {string} cls Class name (may be empty).
 * @param {HTMLElement} parent Parent to append to.
 * @returns {HTMLElement} The new element.
 */
function el(tag, cls, parent) {
  const n = document.createElement(tag);
  if (cls) {
    n.className = cls;
  }
  parent.appendChild(n);
  return n;
}

/**
 * Create the HUD inside a root element.
 *
 * Screens: 'menu' | 'play' | 'pause' | 'end'.
 * Events: play(levelId), retry, next, surge, pause, resume.
 *
 * @param {HTMLElement} root Overlay container (pointer-events: none, so every
 *   interactive element opts back into pointer-events: auto via CSS).
 * @returns {{ update(state: import('../contracts.js').SimState): void,
 *   show(screen: 'menu'|'play'|'pause'|'end', data?: object): void,
 *   on(evt: 'play'|'retry'|'next'|'surge'|'pause'|'resume', fn: (arg?: number) => void): void,
 *   dispose(): void }} HUD handle.
 */
export function createHud(root) {
  // Clear any previous content (e.g. a debug placeholder message).
  root.innerHTML = '';

  const wrap = el('div', 'sg-root', root);
  /** @type {Record<string, Array<(arg?: number) => void>>} */
  const handlers = {
    play: [],
    retry: [],
    next: [],
    surge: [],
    pause: [],
    resume: [],
  };
  let disposed = false;

  /**
   * Emit an event to every registered handler.
   *
   * @param {string} evt Event name.
   * @param {number} [arg] Optional payload (level id for play).
   */
  function emit(evt, arg) {
    const list = handlers[evt];
    if (!list) {
      return;
    }
    for (let i = 0; i < list.length; i++) {
      list[i](arg);
    }
  }

  // -- Play chrome: top bar -------------------------------------------------
  const topbar = el('div', 'sg-topbar', wrap);

  const countPill = el('div', 'sg-pill sg-count', topbar);
  const countIcon = el('span', 'sg-icon', countPill);
  countIcon.innerHTML = icon('sprout');
  const countNum = el('span', 'sg-count-num', countPill);
  countNum.textContent = '0';

  const bars = el('div', 'sg-bars', topbar);

  const fortBar = el('div', 'sg-bar sg-bar--fort', bars);
  const fortIcon = el('span', 'sg-icon', fortBar);
  fortIcon.innerHTML = icon('heart');
  const fortTrack = el('div', 'sg-track', fortBar);
  const fortFill = el('div', 'sg-fill', fortTrack);
  const fortNum = el('span', 'sg-bar-num', fortBar);
  fortNum.textContent = '';

  const keepBar = el('div', 'sg-bar sg-bar--keep', bars);
  const keepIcon = el('span', 'sg-icon', keepBar);
  keepIcon.innerHTML = icon('tower');
  const keepTrack = el('div', 'sg-track', keepBar);
  const keepFill = el('div', 'sg-fill', keepTrack);
  const keepNum = el('span', 'sg-bar-num', keepBar);
  keepNum.textContent = '';

  const pauseBtn = el('button', 'sg-btn sg-pause', topbar);
  pauseBtn.type = 'button';
  pauseBtn.setAttribute('aria-label', 'Pause game');
  pauseBtn.innerHTML = icon('pause');
  pauseBtn.addEventListener('click', () => {
    emit('pause');
  });

  // -- Play chrome: surge button + hint -------------------------------------
  const surgeBtn = el('button', 'sg-surge', wrap);
  surgeBtn.type = 'button';
  surgeBtn.setAttribute('aria-label', 'Fire surge giant when full');
  surgeBtn.setAttribute('aria-disabled', 'true');
  const surgeFill = el('span', 'sg-surge-fill', surgeBtn);
  const surgeLabel = el('span', 'sg-surge-label', surgeBtn);
  surgeLabel.textContent = 'SURGE';
  surgeBtn.addEventListener('click', () => {
    if (currentSurge >= SURGE_COST) {
      // One emit per full meter: the next update() refreshes it from the sim.
      currentSurge = 0;
      emit('surge');
    }
  });

  const hint = el('div', 'sg-hint', wrap);
  hint.textContent = 'Drag to aim \u2022 Hold to fire \u2022 S = surge';

  // -- Menu overlay ----------------------------------------------------------
  const menuOv = el('div', 'sg-overlay', wrap);
  menuOv.hidden = true;
  const menuPanel = el('div', 'sg-panel', menuOv);
  const title = el('h1', 'sg-title', menuPanel);
  title.textContent = 'SWARMGATE';
  const menuSub = el('p', 'sg-sub', menuPanel);
  menuSub.textContent = 'Pick a level';
  const grid = el('div', 'sg-grid', menuPanel);
  /** @type {Array<{ btn: HTMLButtonElement, stars: HTMLElement[] }>} */
  const levelBtns = [];
  for (let lvl = 1; lvl <= 10; lvl++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sg-btn sg-level';
    const num = document.createElement('span');
    num.className = 'sg-level-num';
    num.textContent = String(lvl);
    btn.appendChild(num);
    const starRow = document.createElement('span');
    starRow.className = 'sg-level-stars';
    /** @type {HTMLElement[]} */
    const starSpans = [];
    for (let s = 0; s < 3; s++) {
      const st = document.createElement('span');
      st.className = 'sg-mini-star';
      st.innerHTML = icon('star');
      starRow.appendChild(st);
      starSpans.push(st);
    }
    btn.appendChild(starRow);
    btn.setAttribute('aria-label', `Level ${lvl}`);
    const id = lvl;
    btn.addEventListener('click', () => {
      if (!btn.disabled) {
        emit('play', id);
      }
    });
    grid.appendChild(btn);
    levelBtns.push({ btn, stars: starSpans });
  }

  // -- Pause overlay ----------------------------------------------------------
  const pauseOv = el('div', 'sg-overlay', wrap);
  pauseOv.hidden = true;
  const pausePanel = el('div', 'sg-panel', pauseOv);
  const pauseTitle = el('h2', 'sg-heading', pausePanel);
  pauseTitle.textContent = 'PAUSED';
  const resumeBtn = el('button', 'sg-btn sg-primary', pausePanel);
  resumeBtn.type = 'button';
  resumeBtn.textContent = 'Resume';
  resumeBtn.addEventListener('click', () => {
    emit('resume');
  });
  const restartBtn = el('button', 'sg-btn', pausePanel);
  restartBtn.type = 'button';
  restartBtn.textContent = 'Restart';
  restartBtn.addEventListener('click', () => {
    emit('retry');
  });

  // -- End overlay ------------------------------------------------------------
  const endOv = el('div', 'sg-overlay', wrap);
  endOv.hidden = true;
  const endPanel = el('div', 'sg-panel', endOv);
  const endTitle = el('h2', 'sg-heading sg-end-title', endPanel);
  endTitle.textContent = 'VICTORY';
  const endStars = el('div', 'sg-stars', endPanel);
  /** @type {HTMLElement[]} */
  const endStarSpans = [];
  for (let s = 0; s < 3; s++) {
    const st = el('span', 'sg-star', endStars);
    st.innerHTML = icon('star');
    endStarSpans.push(st);
  }
  const coinRow = el('div', 'sg-coins', endPanel);
  const coinIcon = el('span', 'sg-icon', coinRow);
  coinIcon.innerHTML = icon('coin');
  const coinNum = el('span', 'sg-coin-num', coinRow);
  coinNum.textContent = '0';
  const endBtns = el('div', 'sg-end-btns', endPanel);
  const retryBtn = el('button', 'sg-btn', endBtns);
  retryBtn.type = 'button';
  retryBtn.textContent = 'Retry';
  retryBtn.addEventListener('click', () => {
    emit('retry');
  });
  const nextBtn = el('button', 'sg-btn sg-primary', endBtns);
  nextBtn.type = 'button';
  nextBtn.textContent = 'Next';
  nextBtn.addEventListener('click', () => {
    emit('next');
  });

  // -- Cached per-frame values (update() writes the DOM only on change) ------
  let lastCount = -1;
  let lastFortHp = -1;
  let lastFortMax = -1;
  let lastKeepHp = -1;
  let lastKeepMax = -1;
  let lastSurge = -1;
  let currentSurge = 0;
  let lastReady = false;

  /**
   * Refresh one HP bar. Called only when hp or max changed.
   *
   * @param {HTMLElement} fill Fill element whose width shows the ratio.
   * @param {HTMLElement} num Numeric label element.
   * @param {HTMLElement} bar Row element carrying the low-HP class.
   * @param {number} hp Current HP.
   * @param {number} max Max HP.
   */
  function setBar(fill, num, bar, hp, max) {
    const clamped = max > 0 ? Math.min(Math.max(hp / max, 0), 1) : 0;
    fill.style.width = (clamped * 100).toFixed(1) + '%';
    num.textContent = `${hp}/${max}`;
    bar.classList.toggle('is-low', max > 0 && hp / max < 0.25);
  }

  /**
   * Refresh the surge meter. Called only when the surge value changed.
   *
   * @param {number} value Current surge charge.
   */
  function setSurge(value) {
    const frac = value >= SURGE_COST ? 1 : value <= 0 ? 0 : value / SURGE_COST;
    surgeFill.style.height = (frac * 100).toFixed(1) + '%';
    const ready = value >= SURGE_COST;
    surgeBtn.setAttribute('aria-disabled', ready ? 'false' : 'true');
    if (ready !== lastReady) {
      lastReady = ready;
      surgeBtn.classList.toggle('is-ready', ready);
      surgeLabel.textContent = ready ? 'SURGE!' : 'SURGE';
    }
  }

  /**
   * Refresh the level grid from menu data. Called from show(), not per frame.
   *
   * @param {{ unlocked?: number, stars?: Record<number, number> }} data Menu data.
   */
  function renderMenu(data) {
    const unlocked =
      typeof data.unlocked === 'number'
        ? Math.min(Math.max(Math.floor(data.unlocked), 0), 10)
        : 10;
    const stars = data.stars || {};
    for (let i = 0; i < levelBtns.length; i++) {
      const id = i + 1;
      const entry = levelBtns[i];
      const locked = id > unlocked;
      entry.btn.disabled = locked;
      entry.btn.classList.toggle('is-locked', locked);
      entry.btn.setAttribute(
        'aria-label',
        locked ? `Level ${id} (locked)` : `Level ${id}`,
      );
      const n =
        typeof stars[id] === 'number'
          ? Math.min(Math.max(Math.floor(stars[id]), 0), 3)
          : 0;
      for (let s = 0; s < 3; s++) {
        entry.stars[s].classList.toggle('is-on', s < n);
      }
    }
  }

  /**
   * Refresh the end screen from end data. Called from show(), not per frame.
   *
   * @param {{ won?: boolean, stars?: number, coins?: number }} data End data.
   */
  function renderEnd(data) {
    const won = Boolean(data.won);
    endTitle.textContent = won ? 'VICTORY' : 'DEFEAT';
    endTitle.classList.toggle('is-won', won);
    endTitle.classList.toggle('is-lost', !won);
    const n =
      typeof data.stars === 'number'
        ? Math.min(Math.max(Math.floor(data.stars), 0), 3)
        : 0;
    for (let s = 0; s < 3; s++) {
      endStarSpans[s].classList.toggle('is-on', s < n);
    }
    const coins = typeof data.coins === 'number' ? Math.max(0, Math.floor(data.coins)) : 0;
    coinNum.textContent = String(coins);
    nextBtn.hidden = !won;
  }

  return {
    /**
     * Sync the HUD with fresh sim state. Only touches the DOM when a
     * displayed value changed since the last call.
     *
     * @param {import('../contracts.js').SimState} state Sim state (PLAN §4.3).
     */
    update(state) {
      if (disposed || !state) {
        return;
      }
      const u = state.units;
      if (u) {
        let n = 0;
        const team = u.team;
        const hp = u.hp;
        for (let i = 0, len = u.count; i < len; i++) {
          if (team[i] === TEAM.PLAYER && hp[i] > 0) {
            n++;
          }
        }
        if (n !== lastCount) {
          lastCount = n;
          countNum.textContent = String(n);
        }
      }
      if (state.fortHp !== lastFortHp || state.fortHpMax !== lastFortMax) {
        lastFortHp = state.fortHp;
        lastFortMax = state.fortHpMax;
        setBar(fortFill, fortNum, fortBar, state.fortHp, state.fortHpMax);
      }
      if (state.keepHp !== lastKeepHp || state.keepHpMax !== lastKeepMax) {
        lastKeepHp = state.keepHp;
        lastKeepMax = state.keepHpMax;
        setBar(keepFill, keepNum, keepBar, state.keepHp, state.keepHpMax);
      }
      if (state.surge !== lastSurge) {
        lastSurge = state.surge;
        currentSurge = state.surge;
        setSurge(state.surge);
      }
    },

    /**
     * Switch screens.
     *
     * @param {'menu'|'play'|'pause'|'end'} screen Screen to show.
     * @param {object} [data] Screen data: menu accepts
     *   { unlocked: number, stars: {[id]: 0..3} }, end accepts
     *   { won: boolean, stars: 0..3, coins: number, levelId: number }.
     */
    show(screen, data) {
      if (disposed) {
        return;
      }
      const d = data || {};
      menuOv.hidden = screen !== 'menu';
      pauseOv.hidden = screen !== 'pause';
      endOv.hidden = screen !== 'end';
      const inGame = screen === 'play' || screen === 'pause';
      topbar.hidden = !inGame;
      surgeBtn.hidden = !inGame;
      hint.hidden = !inGame;
      if (screen === 'menu') {
        renderMenu(d);
      } else if (screen === 'end') {
        renderEnd(d);
      }
    },

    /**
     * Register a handler for a HUD event. Several handlers may share one event.
     *
     * @param {'play'|'retry'|'next'|'surge'|'pause'|'resume'} evt Event name.
     * @param {(arg?: number) => void} fn Handler (receives levelId for play).
     */
    on(evt, fn) {
      if (disposed || typeof fn !== 'function') {
        return;
      }
      if (KNOWN_EVENTS.indexOf(evt) === -1 || !handlers[evt]) {
        return;
      }
      handlers[evt].push(fn);
    },

    /** Remove all HUD nodes and drop every handler. */
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      for (let i = 0; i < KNOWN_EVENTS.length; i++) {
        handlers[KNOWN_EVENTS[i]].length = 0;
      }
      wrap.remove();
    },
  };
}
