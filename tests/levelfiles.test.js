/**
 * Level-file tests (T9): every JSON level validates, the PLAN §1
 * introduction order holds, geometry stays inside the lane, and a headless
 * sweeping bot wins levels 1-3.
 */
import { describe, expect, it } from 'vitest';
import { DT, SURGE_COST } from '../src/contracts.js';
import { validateLevel } from '../src/sim/levels.js';
import { createSim, stepSim } from '../src/sim/sim.js';
import { LEVELS, getLevel } from '../src/levels/index.js';

/**
 * Kenney file stems allowed for level props (PLAN §4.5: kebab-case stems,
 * not code keys).
 *
 * @type {Set<string>}
 */
const VALID_STEMS = new Set([
  'tree-small',
  'detail-tree',
  'detail-tree-large',
  'rocks-small',
  'rocks-large',
  'tower-round-base',
  'tower-round-top-a',
  'wall',
  'wall-corner',
  'tile',
  'tile-straight',
]);

/**
 * Ops used by a level's gates.
 *
 * @param {import('../src/contracts.js').Level} level Level to inspect.
 * @returns {string[]} Gate ops in gate order.
 */
function gateOps(level) {
  return level.gates.map((g) => g.op);
}

/**
 * Whether any gate in the level moves.
 *
 * @param {import('../src/contracts.js').Level} level Level to inspect.
 * @returns {boolean} True when a gate has a move blob.
 */
function hasMove(level) {
  return level.gates.some((g) => g.move !== undefined);
}

/**
 * Whether any gate in the level wears out.
 *
 * @param {import('../src/contracts.js').Level} level Level to inspect.
 * @returns {boolean} True when a gate has a uses count.
 */
function hasUses(level) {
  return level.gates.some((g) => g.uses !== undefined);
}

/**
 * Whether any timed wave spawns giants.
 *
 * @param {import('../src/contracts.js').Level} level Level to inspect.
 * @returns {boolean} True when a wave has type GIANT.
 */
function hasGiantWave(level) {
  return (level.waves || []).some((w) => w.type === 'GIANT');
}

describe('level files', () => {
  it('all 10 files pass validateLevel with ids 1..10, unique names, notes and legal geometry', () => {
    expect(LEVELS).toHaveLength(10);
    const failures = [];
    for (const level of LEVELS) {
      const result = validateLevel(level);
      if (!result.ok) {
        failures.push(`level id ${level && level.id}: ${result.errors.join('; ')}`);
      }
    }
    expect(failures).toEqual([]);

    LEVELS.forEach((level, i) => {
      expect(level.id).toBe(i + 1);
    });

    const names = LEVELS.map((level) => level.name);
    expect(new Set(names).size).toBe(10);

    for (const level of LEVELS) {
      expect(typeof level.note).toBe('string');
      expect(level.note.length).toBeGreaterThan(0);
    }

    // Difficulty ramps: fortHp 40-60, keepHp 60-300.
    for (const level of LEVELS) {
      expect(level.fortHp).toBeGreaterThanOrEqual(40);
      expect(level.fortHp).toBeLessThanOrEqual(60);
      expect(level.keepHp).toBeGreaterThanOrEqual(60);
      expect(level.keepHp).toBeLessThanOrEqual(300);
    }

    // Geometry: few gates, z in [8, 50], widths 2-4, no same-band overlaps.
    for (const level of LEVELS) {
      expect(level.gates.length).toBeGreaterThanOrEqual(1);
      expect(level.gates.length).toBeLessThanOrEqual(8);
      for (const g of level.gates) {
        expect(g.z).toBeGreaterThanOrEqual(8);
        expect(g.z).toBeLessThanOrEqual(50);
        expect(g.width).toBeGreaterThanOrEqual(2);
        expect(g.width).toBeLessThanOrEqual(4);
      }
      for (let a = 0; a < level.gates.length; a++) {
        for (let b = a + 1; b < level.gates.length; b++) {
          const ga = level.gates[a];
          const gb = level.gates[b];
          if (Math.abs(ga.z - gb.z) < 5) {
            const a0 = ga.x - ga.width / 2;
            const a1 = ga.x + ga.width / 2;
            const b0 = gb.x - gb.width / 2;
            const b1 = gb.x + gb.width / 2;
            const overlap = Math.min(a1, b1) - Math.max(a0, b0);
            expect(overlap).toBeLessThanOrEqual(0);
          }
        }
      }
    }

    // Props: 10-20 decorations per level, valid stems, outside the lane.
    for (const level of LEVELS) {
      expect(level.props.length).toBeGreaterThanOrEqual(10);
      expect(level.props.length).toBeLessThanOrEqual(20);
      for (const p of level.props) {
        expect(VALID_STEMS.has(p.model)).toBe(true);
        expect(Math.abs(p.x)).toBeGreaterThanOrEqual(7.5);
        expect(p.z).toBeGreaterThanOrEqual(-2);
        expect(p.z).toBeLessThanOrEqual(62);
      }
    }

    // Index lookup matches the files.
    for (let id = 1; id <= 10; id++) {
      expect(getLevel(id)).toBe(LEVELS[id - 1]);
      expect(getLevel(id).id).toBe(id);
    }
    expect(getLevel(0)).toBe(null);
    expect(getLevel(11)).toBe(null);
  });

  it('follows the PLAN §1 introduction order', () => {
    // Levels 1-2 use only mul.
    expect(gateOps(LEVELS[0]).every((op) => op === 'mul')).toBe(true);
    expect(gateOps(LEVELS[1]).every((op) => op === 'mul')).toBe(true);

    // add first appears in level 3.
    expect(gateOps(LEVELS[0])).not.toContain('add');
    expect(gateOps(LEVELS[1])).not.toContain('add');
    expect(gateOps(LEVELS[2])).toContain('add');

    // Moving gates first appear in level 4.
    expect(hasMove(LEVELS[0])).toBe(false);
    expect(hasMove(LEVELS[1])).toBe(false);
    expect(hasMove(LEVELS[2])).toBe(false);
    expect(hasMove(LEVELS[3])).toBe(true);

    // sub/div first appear in levels 5-6.
    for (let i = 0; i < 4; i++) {
      expect(gateOps(LEVELS[i])).not.toContain('sub');
      expect(gateOps(LEVELS[i])).not.toContain('div');
    }
    const earlyBad = gateOps(LEVELS[4]).concat(gateOps(LEVELS[5]));
    expect(earlyBad.some((op) => op === 'sub' || op === 'div')).toBe(true);
    expect(gateOps(LEVELS[4])).toContain('sub');
    expect(gateOps(LEVELS[5])).toContain('div');

    // Wear-out (uses) first appears in level 7.
    for (let i = 0; i < 6; i++) {
      expect(hasUses(LEVELS[i])).toBe(false);
    }
    expect(hasUses(LEVELS[6])).toBe(true);

    // A GIANT wave first appears in level 9.
    for (let i = 0; i < 8; i++) {
      expect(hasGiantWave(LEVELS[i])).toBe(false);
    }
    expect(hasGiantWave(LEVELS[8])).toBe(true);
  });

  it('headless sweeping bot wins levels 1-3 within 120 s', () => {
    const maxSteps = Math.round(120 / DT);
    for (const id of [1, 2, 3]) {
      const sim = createSim(getLevel(id), 1);
      let steps = 0;
      while (sim.state.status === 'playing' && steps < maxSteps) {
        const aimX = 4 * Math.sin(sim.state.time * 0.6);
        stepSim(sim, {
          firing: true,
          surge: sim.state.surge >= SURGE_COST,
          aimX,
        });
        steps += 1;
      }
      expect(sim.state.status).toBe('won');
    }
  });
});
