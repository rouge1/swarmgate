/**
 * Balance targets: headless bots over createSim(level, seed) + stepSim.
 *
 * Seeds 1, 2 and 3 are each asserted separately (the sim is deterministic
 * per seed, and the retune must hold with margin on all of them):
 * - idle  (aimX 0, never fires) loses every level.
 * - sweep (aimX = 4*sin(t*0.6), always fires) wins 1-3, is held to at most
 *   2 stars or losses on 4-7 (losing at least one of the four), and loses
 *   8-10 with keepHp still above 20% of keepMax (a clear margin, not a
 *   near-win).
 * - smart (parks on the nearest alive mul/add gate, always fires) wins every
 *   level with fortHp at or above 20% of fortHpMax (a human has slack):
 *   >= 2 stars on 1-3, <= 2 stars on at least two of 8-10, and every smart
 *   win takes >= 25 s (no instant wins).
 */
import { describe, expect, it } from 'vitest';
import { DT, SURGE_COST } from '../src/contracts.js';
import { createSim, stepSim } from '../src/sim/sim.js';
import { LEVELS } from '../src/levels/index.js';

/** Sim seconds covered by the bots. */
const SIM_BUDGET_S = 180;
/** Minimum smart win time: instant wins mean the level has no challenge. */
const MIN_SMART_WIN_S = 25;
/** Minimum surviving fort fraction on every smart win (human slack). */
const MIN_SMART_FORT_FRACTION = 0.2;
/** Minimum surviving keep fraction when sweep loses 8-10 (clear margin). */
const MIN_SWEEP_KEEP_FRACTION = 0.2;
/** Seeds every target is asserted on. */
const SEEDS = [1, 2, 3];

/**
 * Run one bot on a level and summarize the outcome.
 *
 * @param {import('../src/contracts.js').Level} level Level to play.
 * @param {'idle'|'sweep'|'smart'} mode Bot strategy.
 * @param {number} seed RNG seed.
 * @returns {{ seed: number, level: number, bot: string, status: string,
 *   time: number, fort: string, fortHp: number, fortHpMax: number,
 *   keepHp: number, keepHpMax: number, peak: number, stars: number }}
 *   Summary row.
 */
function runBot(level, mode, seed) {
  const sim = createSim(level, seed);
  const maxSteps = Math.round(SIM_BUDGET_S / DT);
  let stars = 0;
  let steps = 0;
  while (sim.state.status === 'playing' && steps < maxSteps) {
    const t = sim.state.time;
    let aimX = 0;
    let firing = true;
    if (mode === 'idle') {
      aimX = 0;
      firing = false;
    } else if (mode === 'sweep') {
      aimX = 4 * Math.sin(t * 0.6);
    } else {
      // smart: x of the nearest alive mul/add gate (lowest z), else 0.
      let best = null;
      for (const g of sim.state.gates) {
        if (!g.alive) continue;
        if (g.op !== 'mul' && g.op !== 'add') continue;
        if (best === null || g.z < best.z) best = g;
      }
      aimX = best ? best.x : 0;
    }
    stepSim(sim, { aimX, firing, surge: sim.state.surge >= SURGE_COST });
    // Drain the queue every step (clash events are capped per step but still
    // accumulate); remember the stars of the terminal won event.
    for (const e of sim.events) {
      if (e.type === 'won') stars = e.stars;
    }
    sim.events.length = 0;
    steps += 1;
  }
  const s = sim.state;
  return {
    seed,
    level: level.id,
    bot: mode,
    status: s.status,
    time: Number(s.time.toFixed(1)),
    fort: `${s.fortHp}/${s.fortHpMax}`,
    fortHp: s.fortHp,
    fortHpMax: s.fortHpMax,
    keepHp: s.keepHp,
    keepHpMax: s.keepHpMax,
    peak: s.stats.peakPlayerCount,
    stars,
  };
}

/**
 * Assert every balance target for one seed.
 *
 * @param {Map<number, object>} byLevel Rows keyed by level id for one seed.
 * @param {number} seed Seed under test (used in messages).
 */
function expectTargetsForSeed(byLevel, seed) {
  const tag = `seed ${seed}`;

  // Every level: idle loses (never fires, so the horde takes the fort).
  for (let id = 1; id <= 10; id++) {
    expect(byLevel.get(id).idle.status, `${tag} level ${id} idle`).toBe('lost');
  }

  // Levels 1-3: sweep wins; smart wins with >= 2 stars.
  for (const id of [1, 2, 3]) {
    const b = byLevel.get(id);
    expect(b.sweep.status, `${tag} level ${id} sweep`).toBe('won');
    expect(b.smart.status, `${tag} level ${id} smart`).toBe('won');
    expect(b.smart.stars, `${tag} level ${id} smart stars`).toBeGreaterThanOrEqual(2);
  }

  // Levels 4-7: smart wins; sweep never takes 3 stars and loses at least
  // one of the four (L4 is the gentle step up from the tutorial levels).
  let sweepLossesMid = 0;
  for (const id of [4, 5, 6, 7]) {
    const b = byLevel.get(id);
    expect(b.smart.status, `${tag} level ${id} smart`).toBe('won');
    if (b.sweep.status === 'lost') {
      sweepLossesMid += 1;
    } else {
      expect(b.sweep.status, `${tag} level ${id} sweep`).toBe('won');
      expect(b.sweep.stars, `${tag} level ${id} sweep stars`).toBeLessThanOrEqual(2);
    }
  }
  expect(sweepLossesMid, `${tag} mid sweep losses`).toBeGreaterThanOrEqual(1);

  // Levels 8-10: smart wins, pressed to <= 2 stars on at least two of
  // them; sweep loses all three with keep standing (clear margin).
  let smartPressed = 0;
  for (const id of [8, 9, 10]) {
    const b = byLevel.get(id);
    expect(b.smart.status, `${tag} level ${id} smart`).toBe('won');
    if (b.smart.stars <= 2) smartPressed += 1;
    expect(b.sweep.status, `${tag} level ${id} sweep`).toBe('lost');
    expect(
      b.sweep.keepHp / b.sweep.keepHpMax,
      `${tag} level ${id} sweep keep margin`,
    ).toBeGreaterThanOrEqual(MIN_SWEEP_KEEP_FRACTION);
  }
  expect(smartPressed, `${tag} pressed smart wins`).toBeGreaterThanOrEqual(2);

  // Human margin plus no instant wins: every smart win keeps >= 20% of the
  // fort and takes >= 25 s.
  for (let id = 1; id <= 10; id++) {
    const b = byLevel.get(id).smart;
    if (b.status === 'won') {
      expect(
        b.fortHp / b.fortHpMax,
        `${tag} level ${id} smart fort margin`,
      ).toBeGreaterThanOrEqual(MIN_SMART_FORT_FRACTION);
      expect(b.time, `${tag} level ${id} smart time`).toBeGreaterThanOrEqual(
        MIN_SMART_WIN_S,
      );
    }
  }
}

describe('balance targets', () => {
  it(
    'idle/sweep/smart hit their per-level targets on seeds 1-3',
    { timeout: 300000 },
    () => {
      const rows = [];
      for (const seed of SEEDS) {
        for (const level of LEVELS) {
          for (const mode of ['idle', 'sweep', 'smart']) {
            rows.push(runBot(level, mode, seed));
          }
        }
      }
      console.table(
        rows.map((r) => ({
          seed: r.seed,
          level: r.level,
          bot: r.bot,
          status: r.status,
          time: r.time,
          fort: r.fort,
          keep: `${r.keepHp}/${r.keepHpMax}`,
          peak: r.peak,
          stars: r.stars,
        })),
      );
      for (const seed of SEEDS) {
        const byLevel = new Map();
        for (const r of rows) {
          if (r.seed !== seed) continue;
          if (!byLevel.has(r.level)) byLevel.set(r.level, {});
          byLevel.get(r.level)[r.bot] = r;
        }
        expectTargetsForSeed(byLevel, seed);
      }
    },
  );
});
