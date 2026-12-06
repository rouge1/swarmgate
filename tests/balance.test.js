/**
 * Balance targets: headless bots over createSim(level, 1) + stepSim.
 *
 * - idle  (aimX 0, never fires) loses every level.
 * - sweep (aimX = 4*sin(t*0.6), always fires) wins 1-3, is held to at most
 *   2 stars or losses on 4-7, and loses 8-10.
 * - smart (parks on the nearest alive mul/add gate, always fires) wins every
 *   level: >= 2 stars on 1-3, <= 2 stars on at least two of 8-10, and every
 *   smart win takes >= 25 s.
 */
import { describe, expect, it } from 'vitest';
import { DT, SURGE_COST } from '../src/contracts.js';
import { createSim, stepSim } from '../src/sim/sim.js';
import { LEVELS } from '../src/levels/index.js';

/** Sim seconds covered by the bots. */
const SIM_BUDGET_S = 180;
/** Minimum smart win time: instant wins mean the level has no challenge. */
const MIN_SMART_WIN_S = 25;

/**
 * Run one bot on a level and summarize the outcome.
 *
 * @param {import('../src/contracts.js').Level} level Level to play.
 * @param {'idle'|'sweep'|'smart'} mode Bot strategy.
 * @returns {{ level: number, bot: string, status: string, time: number,
 *   fort: string, fortHp: number, fortHpMax: number, keepHp: number,
 *   peak: number, stars: number }} Summary row.
 */
function runBot(level, mode) {
  const sim = createSim(level, 1);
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
    level: level.id,
    bot: mode,
    status: s.status,
    time: Number(s.time.toFixed(1)),
    fort: `${s.fortHp}/${s.fortHpMax}`,
    fortHp: s.fortHp,
    fortHpMax: s.fortHpMax,
    keepHp: s.keepHp,
    peak: s.stats.peakPlayerCount,
    stars,
  };
}

describe('balance targets', () => {
  it(
    'idle loses everywhere; sweep and smart hit their per-level targets',
    { timeout: 300000 },
    () => {
      const rows = [];
      for (const level of LEVELS) {
        for (const mode of ['idle', 'sweep', 'smart']) {
          rows.push(runBot(level, mode));
        }
      }
      console.table(
        rows.map((r) => ({
          level: r.level,
          bot: r.bot,
          status: r.status,
          time: r.time,
          fort: r.fort,
          keep: r.keepHp,
          peak: r.peak,
          stars: r.stars,
        })),
      );
      const byLevel = new Map();
      for (const r of rows) {
        if (!byLevel.has(r.level)) byLevel.set(r.level, {});
        byLevel.get(r.level)[r.bot] = r;
      }

      // Every level: idle loses (never fires, so the horde takes the fort).
      for (let id = 1; id <= 10; id++) {
        expect(byLevel.get(id).idle.status).toBe('lost');
      }

      // Levels 1-3: sweep wins; smart wins with >= 2 stars.
      for (const id of [1, 2, 3]) {
        expect(byLevel.get(id).sweep.status).toBe('won');
        expect(byLevel.get(id).smart.status).toBe('won');
        expect(byLevel.get(id).smart.stars).toBeGreaterThanOrEqual(2);
      }

      // Levels 4-7: smart wins; sweep never takes 3 stars, and loses at
      // least two of the four.
      let sweepLossesMid = 0;
      for (const id of [4, 5, 6, 7]) {
        const b = byLevel.get(id);
        expect(b.smart.status).toBe('won');
        if (b.sweep.status === 'lost') {
          sweepLossesMid += 1;
        } else {
          expect(b.sweep.status).toBe('won');
          expect(b.sweep.stars).toBeLessThanOrEqual(2);
        }
      }
      expect(sweepLossesMid).toBeGreaterThanOrEqual(2);

      // Levels 8-10: smart wins, pressed to <= 2 stars on at least two of
      // them; sweep loses all three.
      let smartPressed = 0;
      for (const id of [8, 9, 10]) {
        const b = byLevel.get(id);
        expect(b.smart.status).toBe('won');
        if (b.smart.stars <= 2) smartPressed += 1;
        expect(b.sweep.status).toBe('lost');
      }
      expect(smartPressed).toBeGreaterThanOrEqual(2);

      // No instant wins: every smart win takes >= 25 s.
      for (let id = 1; id <= 10; id++) {
        const b = byLevel.get(id).smart;
        if (b.status === 'won') {
          expect(b.time).toBeGreaterThanOrEqual(MIN_SMART_WIN_S);
        }
      }
    },
  );
});
