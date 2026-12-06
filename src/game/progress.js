/**
 * Persistent unlock / best-stars / banked-coins progress.
 * Owner: M2 integration.
 *
 * localStorage key `swarmgate.progress.v1`:
 * `{ unlocked: 1..10, stars: { [id]: 0..3 }, coins: number }`.
 * Every read is defensive: missing storage, bad JSON or out-of-range values
 * fall back to `{ unlocked: 1, stars: {}, coins: 0 }` with a warning.
 * Nothing here runs per frame, so clarity wins over pooling.
 */

import { MAX_LEVEL } from './maxLevel.js';

/** localStorage key for progress. */
export const PROGRESS_KEY = 'swarmgate.progress.v1';

/**
 * Fresh default progress: only level 1 unlocked, no stars, no coins.
 *
 * @returns {{ unlocked: number, stars: Record<number, number>, coins: number }}
 */
export function defaultProgress() {
  return { unlocked: 1, stars: {}, coins: 0 };
}

/**
 * Coerce a value to an integer, falling back when it is not a number.
 *
 * @param {*} v Value to coerce.
 * @param {number} fallback Fallback integer.
 * @returns {number} Integer or the fallback.
 */
function toInt(v, fallback) {
  let n;
  if (typeof v === 'number') {
    n = Math.floor(v);
  } else {
    n = parseInt(v, 10);
  }
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Sanitize a raw parsed value into a valid progress object.
 *
 * @param {*} raw Parsed JSON (or anything else).
 * @returns {{ unlocked: number, stars: Record<number, number>, coins: number }}
 */
export function sanitizeProgress(raw) {
  const out = defaultProgress();
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return out;
  }
  out.unlocked = Math.min(Math.max(toInt(raw.unlocked, 1), 1), MAX_LEVEL);
  const stars = raw.stars;
  if (stars !== null && typeof stars === 'object' && !Array.isArray(stars)) {
    for (let id = 1; id <= MAX_LEVEL; id++) {
      const s = toInt(stars[id], 0);
      if (s > 0) {
        out.stars[id] = Math.min(s, 3);
      }
    }
  }
  out.coins = Math.max(toInt(raw.coins, 0), 0);
  return out;
}

/**
 * Load progress from localStorage, defensively.
 *
 * @returns {{ unlocked: number, stars: Record<number, number>, coins: number }}
 */
export function loadProgress() {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (raw === null) {
      return defaultProgress();
    }
    return sanitizeProgress(JSON.parse(raw));
  } catch (err) {
    console.warn('[swarmgate] bad progress data, using defaults');
    return defaultProgress();
  }
}

/**
 * Persist progress to localStorage. Warns instead of throwing when storage
 * is unavailable (e.g. private browsing).
 *
 * @param {{ unlocked: number, stars: Record<number, number>, coins: number }} p
 */
export function saveProgress(p) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch (err) {
    console.warn('[swarmgate] could not save progress');
  }
}

/**
 * Payload for `hud.show('menu', ...)`.
 *
 * @param {{ unlocked: number, stars: Record<number, number> }} p Progress.
 * @returns {{ unlocked: number, stars: Record<number, number> }} Menu data.
 */
export function menuData(p) {
  return { unlocked: p.unlocked, stars: p.stars };
}

/**
 * Coins shown on the end screen (win or loss).
 *
 * @param {number} stars Stars earned (0 on a loss).
 * @param {number} peakPlayerCount Highest live player-unit count this level.
 * @returns {number} Coins earned this level.
 */
export function coinsFor(stars, peakPlayerCount) {
  const st = Math.min(Math.max(toInt(stars, 0), 0), 3);
  const peak = Math.max(toInt(peakPlayerCount, 0), 0);
  return st * 10 + Math.floor(peak / 10);
}

/**
 * Record a win: unlock N+1 (capped at MAX_LEVEL), keep the best stars for
 * the level, bank the earned coins and save. Losses are not recorded here:
 * the end screen still shows the formula value, but nothing persists.
 *
 * @param {{ unlocked: number, stars: Record<number, number>, coins: number }} p
 * @param {number} levelId Won level id (1-based).
 * @param {number} stars Stars earned (0..3).
 * @param {number} peakPlayerCount Highest live player-unit count this level.
 * @returns {number} Coins earned (and banked).
 */
export function recordWin(p, levelId, stars, peakPlayerCount) {
  const id = Math.min(Math.max(toInt(levelId, 1), 1), MAX_LEVEL);
  const st = Math.min(Math.max(toInt(stars, 0), 0), 3);
  const earned = coinsFor(st, peakPlayerCount);
  if (st > toInt(p.stars[id], 0)) {
    p.stars[id] = st;
  }
  if (id < MAX_LEVEL && p.unlocked < id + 1) {
    p.unlocked = id + 1;
  }
  p.coins = Math.max(toInt(p.coins, 0), 0) + earned;
  saveProgress(p);
  return earned;
}
