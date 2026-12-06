/**
 * Routes drained `sim.events` into audio, particles and floaters.
 * Owner: M2 integration.
 *
 * No allocations per routed event: gate-pass deltas accumulate into
 * preallocated per-gate sums ticked down by `update(dt)` (mul gates emit one
 * event per crossing unit, so a per-event floater would spam "+1"). Floater
 * text strings are built only when a window closes, not per event. The only
 * per-frame work is the 32-slot timer tick plus a plain loop over the events
 * the caller drained.
 */

import { CANNON_Z, EVENTS, LANE_LENGTH, UTYPE } from '../contracts.js';

/** gatePassed deltas aggregate per gate over this window before one floater. */
const WINDOW_S = 0.25;

/** Floater height above a gate. */
const GATE_Y = 2.6;

/** Floater colors for aggregated gate deltas. */
const POS_COLOR = '#7dffb0';
const NEG_COLOR = '#ff6b5a';

/** Floater color for wear-out value changes. */
const WORN_COLOR = '#ffffff';

/** SURGE! floater: color and height above the cannon. */
const SURGE_COLOR = '#ffd94d';
const SURGE_Y = 2.2;

/** Delay between the won/lost event and the end screen. */
const END_DELAY = 1.2;

/**
 * Create the router. The audio/particles/floaters handles are stored once;
 * `setGates`/`reset` re-point the live gate list on every level start.
 *
 * @param {{ play(name: string, opts?: object): void }} audio Audio handle.
 * @param {{ burst(kind: string, x: number, y: number, z: number, n: number): void }} particles
 * @param {{ spawn(text: string, x: number, y: number, z: number, color: string): void }} floaters
 * @param {{ shake(amplitude: number, duration: number): void }|null} [sceneHandle] Scene handle for screen shake (optional).
 * @returns {{ setGates(g: object[]|null): void, setOnEnd(fn: ((won: boolean, stars: number) => void)|null): void,
 *   setSceneHandle(h: object|null): void,
 *   reset(g: object[]|null): void,
 *   route(ev: object, state: object): void, update(dt: number): void }} Router.
 */
export function createFxRouter(audio, particles, floaters, sceneHandle = null) {
  // Per-gate aggregation windows, indexed by gate id (0..31).
  const sums = new Float64Array(32);
  const timers = new Float64Array(32);
  const gateX = new Float32Array(32);
  const gateZ = new Float32Array(32);
  /** Live runtime gates for op/position lookups (re-pointed per level). */
  let gates = null;
  /** Scene handle for screen shake (set once, re-pointed via setSceneHandle). */
  let scene = sceneHandle;
  let endPending = false;
  let endTimer = 0;
  let endWon = false;
  let endStars = 0;
  /** Fired once, ~1.2 s after won/lost. Assigned per session, never per frame. */
  let onEnd = null;

  /**
   * Find a live gate by id.
   *
   * @param {number} id Gate id.
   * @returns {object|null} Gate or null.
   */
  function findGate(id) {
    if (gates === null) {
      return null;
    }
    for (let i = 0; i < gates.length; i++) {
      if (gates[i].id === id) {
        return gates[i];
      }
    }
    return null;
  }

  /**
   * Flush one gate's window: a single floater plus the pitched gate blip.
   * No-op for a zero sum. The text string is built here only, not per event.
   *
   * @param {number} id Gate id.
   */
  function flushGate(id) {
    const sum = sums[id];
    sums[id] = 0;
    timers[id] = 0;
    if (sum === 0) {
      return;
    }
    const n = Math.round(sum);
    const text = n > 0 ? '+' + n : '−' + -n;
    floaters.spawn(text, gateX[id], GATE_Y, gateZ[id], n > 0 ? POS_COLOR : NEG_COLOR);
    audio.play('gate', { delta: n });
  }

  /**
   * Floater text for a wear-out step: the new value with its op glyph, or
   * ✖ when the gate died (newValue 0).
   *
   * @param {string|null} op Gate op, if known.
   * @param {number} value New gate value (0 = dead).
   * @returns {string} Floater text (built on wear events only).
   */
  function wornText(op, value) {
    if (!(value > 0)) {
      return '✖';
    }
    if (op === 'mul') {
      return '×' + value;
    }
    if (op === 'add') {
      return '+' + value;
    }
    if (op === 'sub') {
      return '−' + value;
    }
    if (op === 'div') {
      return '÷' + value;
    }
    return String(value);
  }

  return {
    /**
     * Point the router at a level's gates (for op/position lookups).
     *
     * @param {object[]|null} g Runtime gates.
     */
    setGates(g) {
      gates = g;
    },

    /**
     * Callback fired once ~1.2 s after won/lost.
     *
     * @param {((won: boolean, stars: number) => void)|null} fn Callback.
     */
    setOnEnd(fn) {
      onEnd = fn;
    },

    /**
     * Point the router at a scene handle for screen shake.
     *
     * @param {object|null} h Scene handle with a `shake(a, d)` method.
     */
    setSceneHandle(h) {
      scene = h === undefined ? null : h;
    },

    /**
     * Clear aggregation windows and any pending end (call on level start).
     *
     * @param {object[]|null} g Runtime gates of the new level.
     */
    reset(g) {
      gates = g === undefined ? null : g;
      for (let i = 0; i < 32; i++) {
        sums[i] = 0;
        timers[i] = 0;
      }
      endPending = false;
      endTimer = 0;
    },

    /**
     * Route one drained sim event. Payload fields are the PLAN §4.4 table.
     *
     * @param {object} ev Sim event.
     * @param {object} state Sim state (for cannonX on surgeReady).
     */
    route(ev, state) {
      const type = ev.type;
      if (type === EVENTS.FIRED) {
        audio.play('fire');
        if (ev.utype === UTYPE.GIANT) {
          particles.burst('star', ev.x, 1.2, ev.z, 10);
        }
      } else if (type === EVENTS.GATE_PASSED) {
        const id = ev.gateId | 0;
        if (id >= 0 && id < 32) {
          if (timers[id] <= 0) {
            timers[id] = WINDOW_S;
          }
          sums[id] += ev.delta;
          gateX[id] = ev.x;
          gateZ[id] = ev.z;
        }
      } else if (type === EVENTS.GATE_WORN) {
        const id = ev.gateId | 0;
        const g = findGate(id);
        let x = gateX[id];
        let z = gateZ[id];
        if (g !== null) {
          x = g.x;
          z = g.z;
        }
        floaters.spawn(wornText(g !== null ? g.op : null, ev.newValue), x, GATE_Y, z, WORN_COLOR);
        particles.burst('smoke', x, 1.0, z, 6);
      } else if (type === EVENTS.CLASH) {
        particles.burst('spark', ev.x, 0.4, ev.z, 3);
        audio.play('clash');
      } else if (type === EVENTS.KEEP_HIT) {
        particles.burst('smoke', 0, 2, LANE_LENGTH, 8);
        audio.play('keepHit');
        if (scene !== null && typeof scene.shake === 'function') {
          scene.shake(0.08, 0.15);
        }
      } else if (type === EVENTS.FORT_HIT) {
        particles.burst('smoke', 0, 1, 0.5, 8);
        if (scene !== null && typeof scene.shake === 'function') {
          scene.shake(0.2, 0.3);
        }
      } else if (type === EVENTS.SURGE_READY) {
        const cx = state !== null && state !== undefined ? state.cannonX : 0;
        floaters.spawn('SURGE!', cx, SURGE_Y, CANNON_Z, SURGE_COLOR);
      } else if (type === EVENTS.WON) {
        audio.play('win');
        endPending = true;
        endTimer = END_DELAY;
        endWon = true;
        endStars = ev.stars | 0;
      } else if (type === EVENTS.LOST) {
        audio.play('lose');
        endPending = true;
        endTimer = END_DELAY;
        endWon = false;
        endStars = 0;
      }
    },

    /**
     * Tick aggregation windows and the end-screen delay.
     *
     * @param {number} dt Frame dt in seconds (0 freezes windows).
     */
    update(dt) {
      if (!(dt > 0)) {
        return;
      }
      for (let i = 0; i < 32; i++) {
        if (timers[i] > 0) {
          timers[i] -= dt;
          if (timers[i] <= 0) {
            flushGate(i);
          }
        }
      }
      if (endPending) {
        endTimer -= dt;
        if (endTimer <= 0) {
          endPending = false;
          if (onEnd !== null) {
            onEnd(endWon, endStars);
          }
        }
      }
    },
  };
}
