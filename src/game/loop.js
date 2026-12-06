/**
 * The single requestAnimationFrame loop: fixed-step accumulator around the
 * sim, then one sync/render pass. Owner: M2 integration.
 *
 * Rules (PLAN §2): `input.getInput()` runs exactly once per frame and the
 * returned object is copied into one reusable step-input (no allocation per
 * frame); `surge` is a one-shot, so it is cleared after the first step of
 * the frame. At most 4 steps run per frame and any remainder past 4 steps
 * is dropped. Pause stops stepping but keeps rendering.
 */

import { DT } from '../contracts.js';

/** Clamp on a single frame's real dt (background-tab jumps). */
const MAX_FRAME_DT = 0.25;

/** Maximum sim steps per animation frame. */
const MAX_STEPS = 4;

/**
 * Create the loop. `step` advances the sim once; `sync` drains events and
 * renders. Both callbacks are stored once (never created per frame).
 *
 * @param {{ input: { getInput(): object },
 *   step(stepInput: object): void, sync(frameDt: number): void }} opts
 * @returns {{ stats: { fps: number, steps: number },
 *   start(): void, stop(): void,
 *   setPaused(p: boolean): void, isPaused(): boolean }} Loop handle.
 */
export function createLoop(opts) {
  const input = opts.input;
  const step = opts.step;
  const sync = opts.sync;
  // Reused every frame: the only InputState the sim ever sees.
  const stepInput = { aimX: 0, firing: false, surge: false };
  // Reused stats for the ?stats=1 overlay.
  const stats = { fps: 0, steps: 0 };
  let running = false;
  let rafId = 0;
  let last = 0;
  let acc = 0;
  let paused = false;

  /**
   * One animation frame: sample input once, step 0..4 times, sync + render.
   *
   * @param {number} now rAF timestamp in milliseconds.
   */
  function frame(now) {
    if (!running) {
      return;
    }
    rafId = requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (!(dt >= 0)) {
      dt = 0;
    } else if (dt > MAX_FRAME_DT) {
      dt = MAX_FRAME_DT;
    }
    if (dt > 0) {
      stats.fps += 1 / dt * 0.05 - stats.fps * 0.05;
    }
    const src = input.getInput();
    stepInput.aimX = src.aimX;
    stepInput.firing = src.firing;
    // Surge is a one-shot: latch it until a sim step actually consumes it, so
    // a press on a zero-step frame (acc < DT, or paused) is not lost.
    if (src.surge) {
      stepInput.surge = true;
    }
    let steps = 0;
    if (!paused) {
      acc += dt;
      while (acc >= DT && steps < MAX_STEPS) {
        step(stepInput);
        acc -= DT;
        steps++;
        stepInput.surge = false;
      }
      if (acc >= DT) {
        acc = 0;
      }
    } else {
      acc = 0;
    }
    stats.steps = steps;
    sync(dt);
  }

  return {
    stats,
    /** Start the rAF loop (idempotent). */
    start() {
      if (running) {
        return;
      }
      running = true;
      last = performance.now();
      acc = 0;
      rafId = requestAnimationFrame(frame);
    },
    /** Stop the rAF loop. */
    stop() {
      running = false;
      cancelAnimationFrame(rafId);
    },
    /**
     * Pause or resume stepping (rendering continues either way).
     *
     * @param {boolean} p True to pause.
     */
    setPaused(p) {
      paused = !!p;
      if (paused) {
        acc = 0;
      }
    },
    /** @returns {boolean} True while stepping is paused. */
    isPaused() {
      return paused;
    },
  };
}
