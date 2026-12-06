import { describe, expect, it } from 'vitest';
import { EVENTS, LANE_HALF_WIDTH, SURGE_COST, TEAM, UTYPE } from '../src/contracts.js';
import { createSim, stepSim } from '../src/sim/sim.js';
import { spawnUnit } from '../src/sim/units.js';
import detLevel from './fixtures/det.json';
import loseLevel from './fixtures/lose.json';
import winLevel from './fixtures/win.json';

/**
 * Scripted input: aim sweeps across the lane, firing on/off, one surge.
 *
 * @param {number} step Step index.
 * @returns {{ aimX: number, firing: boolean, surge: boolean }} Input.
 */
function scriptedInput(step) {
  const sweep = (step % 240) / 240;
  return {
    aimX: sweep * 2 * LANE_HALF_WIDTH - LANE_HALF_WIDTH,
    firing: step < 500 || (step >= 700 && step < 1200),
    surge: step === 600,
  };
}

/**
 * Deterministic string snapshot of everything the sim owns: time, counts,
 * all live x/z/hp/team/type/id, hps, surge, status, fired stat and the
 * number of queued events.
 *
 * @param {import('../src/contracts.js').Sim} sim Sim to snapshot.
 * @returns {string} Snapshot string.
 */
function stateHash(sim) {
  const s = sim.state;
  const u = s.units;
  const parts = [
    s.time.toFixed(6),
    u.count,
    u.nextId,
    s.cannonX.toFixed(4),
    s.fortHp,
    s.keepHp,
    s.surge,
    s.status,
    s.stats.fired,
    s.stats.peakPlayerCount,
    sim.events.length,
  ];
  for (let i = 0; i < u.count; i++) {
    parts.push(
      u.x[i].toFixed(4),
      u.z[i].toFixed(4),
      u.hp[i],
      u.team[i],
      u.type[i],
      u.id[i],
    );
  }
  return parts.join(',');
}

/**
 * Count queued events of one type.
 *
 * @param {import('../src/contracts.js').Sim} sim Sim whose events to count.
 * @param {string} type Event type.
 * @returns {number} Count.
 */
function countEvents(sim, type) {
  let n = 0;
  for (const e of sim.events) {
    if (e.type === type) {
      n++;
    }
  }
  return n;
}

describe('sim loop', () => {
  it('is deterministic: same seed + inputs => identical state after 3600 steps', () => {
    const run = (seed) => {
      const sim = createSim(detLevel, seed);
      for (let step = 0; step < 3600; step++) {
        stepSim(sim, scriptedInput(step));
      }
      return stateHash(sim);
    };
    const a = run(1234);
    const b = run(1234);
    expect(a).toBe(b);
    // The game must still be playing so the hash covers live play, not a frozen end screen.
    const sim = createSim(detLevel, 1234);
    for (let step = 0; step < 3600; step++) {
      stepSim(sim, scriptedInput(step));
    }
    expect(sim.state.status).toBe('playing');
  });

  it('gives a different hash for a different seed when waves use the rng', () => {
    const run = (seed) => {
      const sim = createSim(detLevel, seed);
      for (let step = 0; step < 3600; step++) {
        stepSim(sim, scriptedInput(step));
      }
      return stateHash(sim);
    };
    expect(run(1234)).not.toBe(run(9999));
  });

  it('fires exactly 6 shots per second of firing and clamps aim', () => {
    const sim = createSim(winLevel, 1);
    const input = { aimX: 0, firing: true, surge: false };
    for (let i = 0; i < 60; i++) {
      stepSim(sim, input);
    }
    expect(countEvents(sim, EVENTS.FIRED)).toBe(6);
    // The accumulator resets when firing stops: a fresh burst fires at once.
    for (let i = 0; i < 10; i++) {
      stepSim(sim, { aimX: 0, firing: false, surge: false });
    }
    const before = countEvents(sim, EVENTS.FIRED);
    stepSim(sim, { aimX: 0, firing: true, surge: false });
    expect(countEvents(sim, EVENTS.FIRED)).toBe(before + 1);

    const right = createSim(winLevel, 1);
    stepSim(right, { aimX: 100, firing: false, surge: false });
    expect(right.state.cannonX).toBe(LANE_HALF_WIDTH - 0.5);
    const left = createSim(winLevel, 1);
    stepSim(left, { aimX: -100, firing: false, surge: false });
    expect(left.state.cannonX).toBe(-(LANE_HALF_WIDTH - 0.5));
  });

  it('fired grunts spread across x', () => {
    const sim = createSim(winLevel, 1);
    const input = { aimX: 0, firing: true, surge: false };
    for (let i = 0; i < 120; i++) {
      stepSim(sim, input);
    }
    const u = sim.state.units;
    const xs = [];
    for (let i = 0; i < u.count; i++) {
      if (u.team[i] === TEAM.PLAYER && u.hp[i] > 0) {
        xs.push(u.x[i]);
      }
    }
    const distinct = new Set();
    let min = Infinity;
    let max = -Infinity;
    for (const x of xs) {
      distinct.add(Math.round(x * 1000) / 1000);
      if (x < min) min = x;
      if (x > max) max = x;
      // Spawn jitter is +/-0.35 around the cannon; allow half a unit of slack.
      expect(Math.abs(x)).toBeLessThanOrEqual(0.36 + 0.5);
    }
    expect(distinct.size).toBeGreaterThanOrEqual(10);
    expect(max - min).toBeGreaterThanOrEqual(0.3);
  });

  it('emits surgeReady once at 40 shots; surge spends the meter on one giant', () => {
    const sim = createSim(winLevel, 7);
    for (let i = 0; i < 400; i++) {
      stepSim(sim, { aimX: 0, firing: true, surge: false });
    }
    expect(countEvents(sim, EVENTS.FIRED)).toBe(40);
    expect(countEvents(sim, EVENTS.SURGE_READY)).toBe(1);
    expect(sim.state.surge).toBe(SURGE_COST);

    stepSim(sim, { aimX: 1.5, firing: false, surge: true });
    expect(sim.state.surge).toBe(0);
    let giants = 0;
    let giantAtCannon = false;
    const u = sim.state.units;
    for (let i = 0; i < u.count; i++) {
      if (u.team[i] === TEAM.PLAYER && u.type[i] === UTYPE.GIANT) {
        giants++;
        if (Math.abs(u.x[i] - 1.5) < 0.1) {
          giantAtCannon = true;
        }
      }
    }
    expect(giants).toBe(1);
    expect(giantAtCannon).toBe(true);
    const firedGiant = sim.events.some(
      (e) => e.type === EVENTS.FIRED && e.utype === UTYPE.GIANT,
    );
    expect(firedGiant).toBe(true);

    // The meter re-arms: 40 more shots emit surgeReady a second time.
    for (let i = 0; i < 400; i++) {
      stepSim(sim, { aimX: 0, firing: true, surge: false });
    }
    expect(countEvents(sim, EVENTS.SURGE_READY)).toBe(2);
  });

  it('wins with 3 stars when an unopposed cannon drops a weak keep', () => {
    const sim = createSim(winLevel, 42);
    let steps = 0;
    while (sim.state.status === 'playing' && steps < 1500) {
      stepSim(sim, { aimX: 0, firing: true, surge: false });
      steps++;
    }
    expect(sim.state.status).toBe('won');
    const won = sim.events.filter((e) => e.type === EVENTS.WON);
    expect(won.length).toBe(1);
    expect(won[0].stars).toBe(3);
  });

  it('loses when idle against waves marching on the fort', () => {
    const sim = createSim(loseLevel, 42);
    let steps = 0;
    while (sim.state.status === 'playing' && steps < 1500) {
      stepSim(sim, { aimX: 0, firing: false, surge: false });
      steps++;
    }
    expect(sim.state.status).toBe('lost');
    expect(countEvents(sim, EVENTS.LOST)).toBe(1);
    expect(countEvents(sim, EVENTS.FORT_HIT)).toBeGreaterThan(0);
  });

  it('changes nothing after the end', () => {
    const sim = createSim(loseLevel, 42);
    while (sim.state.status === 'playing') {
      stepSim(sim, { aimX: 0, firing: false, surge: false });
    }
    const frozen = stateHash(sim);
    const eventCount = sim.events.length;
    for (let i = 0; i < 10; i++) {
      stepSim(sim, { aimX: i - 5, firing: true, surge: true });
    }
    expect(stateHash(sim)).toBe(frozen);
    expect(sim.events.length).toBe(eventCount);
  });

  it('steps 3000 units in under 3 ms on average', () => {
    const sim = createSim(winLevel, 7);
    for (let i = 0; i < 3000; i++) {
      const team = i % 2 === 0 ? TEAM.PLAYER : TEAM.ENEMY;
      const type = i % 5 === 0 ? UTYPE.GIANT : UTYPE.GRUNT;
      spawnUnit(sim.state.units, team, type, (i % 24) * 0.5 - 6, 30);
    }
    expect(sim.state.units.count).toBe(3000);
    const input = { aimX: 0, firing: false, surge: false };
    // Warm up once so setup costs do not pollute the average.
    stepSim(sim, input);
    expect(sim.state.status).toBe('playing');
    const t0 = performance.now();
    for (let i = 0; i < 100; i++) {
      stepSim(sim, input);
    }
    const avg = (performance.now() - t0) / 100;
    expect(avg).toBeLessThan(3);
  });
});
