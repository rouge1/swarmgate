import { describe, expect, it } from 'vitest';
import {
  ADD_RECHARGE,
  DT,
  EVENTS,
  GIANT_GATE_DAMAGE,
  LANE_HALF_WIDTH,
  MAX_GIANTS,
  TEAM,
  UTYPE,
  UNIT_STATS,
} from '../src/contracts.js';
import { compactUnits, createUnits, spawnUnit } from '../src/sim/units.js';
import { createRng } from '../src/sim/rng.js';
import { applyGates, createGates, updateGates } from '../src/sim/gates.js';

/** Count live units of one team. */
function aliveCount(u, team) {
  let n = 0;
  for (let i = 0; i < u.count; i++) {
    if (u.hp[i] > 0 && u.team[i] === team) n++;
  }
  return n;
}

/** Count live giants of both teams. */
function aliveGiants(u) {
  let n = 0;
  for (let i = 0; i < u.count; i++) {
    if (u.hp[i] > 0 && u.type[i] === UTYPE.GIANT) n++;
  }
  return n;
}

/** Spawn `count` player grunts at (x, z). Returns their slots. */
function spawnGrunts(u, count, x = 0, z = 0) {
  const slots = [];
  for (let k = 0; k < count; k++) {
    slots.push(spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, x, z));
  }
  return slots;
}

/** Move slot i across a gate at gz in one step (prevZ stays, z jumps past). */
function cross(u, i, gz) {
  u.prevZ[i] = u.z[i];
  u.z[i] = gz + 1;
}

/** A mul x2 gate at z=5, x=0, width 2. */
function mulGate(over = {}) {
  return { id: 0, x: 0, z: 5, width: 2, op: 'mul', value: 2, ...over };
}

describe('createGates', () => {
  it('initializes runtime state from level definitions', () => {
    const gates = createGates([
      { id: 3, x: 1.5, z: 8, width: 2, op: 'sub', value: 5 },
      { id: 7, x: -2, z: 12, width: 3, op: 'mul', value: 3, uses: 4, move: { amp: 2, speed: 1.2 } },
    ]);
    expect(gates).toHaveLength(2);
    const sub = gates[0];
    expect(sub.id).toBe(3);
    expect(sub.baseX).toBe(1.5);
    expect(sub.x).toBe(1.5);
    expect(sub.z).toBe(8);
    expect(sub.width).toBe(2);
    expect(sub.op).toBe('sub');
    expect(sub.value).toBe(5);
    expect(sub.uses).toBeUndefined(); // only gates with `uses` wear out
    expect(sub.processed).toBe(0);
    expect(sub.recharge).toBe(0);
    expect(sub.counter).toBe(5); // sub absorbs `value` units up front
    expect(sub.alive).toBe(true);

    const mul = gates[1];
    expect(mul.uses).toBe(4);
    expect(mul.counter).toBe(0); // only sub primes the counter
    expect(mul.move).toEqual({ amp: 2, speed: 1.2 });
  });

  it('handles an empty level', () => {
    expect(createGates([])).toEqual([]);
  });
});

describe('worked examples (PLAN §1)', () => {
  it('10 units through x2 -> 20', () => {
    const u = createUnits(100);
    const slots = spawnGrunts(u, 10);
    const gates = createGates([mulGate()]);
    const events = [];
    for (const i of slots) cross(u, i, 5);
    applyGates(u, gates, createRng(1), events);
    expect(aliveCount(u, TEAM.PLAYER)).toBe(20);
    const passed = events.filter((e) => e.type === EVENTS.GATE_PASSED);
    expect(passed).toHaveLength(10);
    for (const e of passed) {
      expect(e.gateId).toBe(0);
      expect(e.x).toBe(0);
      expect(e.z).toBe(5);
      expect(e.delta).toBe(1); // one clone per crossing unit
    }
  });

  it('add +10: one unit -> 11, ten units spanning the recharge -> 20, ready again later', () => {
    const u = createUnits(200);
    const gates = createGates([{ id: 0, x: 0, z: 5, width: 2, op: 'add', value: 10 }]);
    const rng = createRng(2);
    const events = [];

    // One unit fires alone: it triggers, 10 clones spawn, gate recharges.
    const first = spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, 0, 0);
    cross(u, first, 5);
    applyGates(u, gates, rng, events);
    expect(aliveCount(u, TEAM.PLAYER)).toBe(11);
    expect(gates[0].recharge).toBeCloseTo(ADD_RECHARGE, 6);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: EVENTS.GATE_PASSED, gateId: 0, delta: 10 });

    // Ten units fired at 6/s (every 9 steps = 0.15 s) all within the 1.5 s
    // recharge window: only the first triggers -> 11 + 9 unchanged = 20.
    const stream = spawnGrunts(u, 9); // units 2..10 (first already crossed)
    let step = 0;
    for (; step <= 81; step++) {
      if (step > 0 && step % 9 === 0) {
        const idx = stream[step / 9 - 1];
        cross(u, idx, 5);
      }
      applyGates(u, gates, rng, events); // ticks the recharge each step
    }
    expect(step * DT).toBeLessThan(ADD_RECHARGE); // last crossing still recharging
    expect(aliveCount(u, TEAM.PLAYER)).toBe(20);
    expect(events.filter((e) => e.type === EVENTS.GATE_PASSED)).toHaveLength(1);

    // 100 steps after the trigger (t ≈ 1.67 s > 1.5 s) the gate is ready.
    for (; step < 100; step++) applyGates(u, gates, rng, events);
    expect(gates[0].recharge).toBe(0);
    const late = spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, 0, 0);
    cross(u, late, 5);
    applyGates(u, gates, rng, events);
    expect(aliveCount(u, TEAM.PLAYER)).toBe(31); // 20 + late unit + 10 clones
    expect(gates[0].recharge).toBeCloseTo(ADD_RECHARGE, 6);
  });

  it('8 units through -5 -> 3 survive and the gate is gone', () => {
    const u = createUnits(100);
    const slots = spawnGrunts(u, 8);
    const gates = createGates([{ id: 1, x: 0, z: 5, width: 2, op: 'sub', value: 5 }]);
    const events = [];
    for (const i of slots) cross(u, i, 5);
    applyGates(u, gates, createRng(3), events);
    expect(aliveCount(u, TEAM.PLAYER)).toBe(3);
    expect(gates[0].alive).toBe(false);
    expect(gates[0].counter).toBe(0);
    const passed = events.filter((e) => e.type === EVENTS.GATE_PASSED);
    expect(passed).toHaveLength(5); // the five absorbed units
    for (const e of passed) expect(e.delta).toBe(-1);
  });

  it('10 units through /2 -> 5 survive', () => {
    const u = createUnits(100);
    const slots = spawnGrunts(u, 10);
    const gates = createGates([{ id: 2, x: 0, z: 5, width: 2, op: 'div', value: 2 }]);
    const events = [];
    for (const i of slots) cross(u, i, 5);
    applyGates(u, gates, createRng(4), events);
    compactUnits(u);
    expect(u.count).toBe(5);
    expect(aliveCount(u, TEAM.PLAYER)).toBe(5);
    // Crossings 1, 3, 5, 7, 9 survive; the rest are killed (delta -1 each).
    expect(events.filter((e) => e.type === EVENTS.GATE_PASSED)).toHaveLength(5);
    expect(gates[0].alive).toBe(true); // div gates do not break
  });
});

describe('crossing rules', () => {
  it('a unit never triggers the same gate twice', () => {
    const u = createUnits(100);
    const [i] = spawnGrunts(u, 1);
    const gates = createGates([mulGate()]);
    const events = [];
    cross(u, i, 5);
    applyGates(u, gates, createRng(5), events);
    expect(aliveCount(u, TEAM.PLAYER)).toBe(2);
    // Walk back below the gate, then cross again: still no second trigger.
    u.z[i] = 1;
    u.prevZ[i] = 1;
    cross(u, i, 5);
    applyGates(u, gates, createRng(5), events);
    expect(aliveCount(u, TEAM.PLAYER)).toBe(2);
    expect(events).toHaveLength(1);
  });

  it('clones never trigger the gate that spawned them (same step and next)', () => {
    const u = createUnits(100);
    const [i] = spawnGrunts(u, 1);
    const gates = createGates([mulGate()]);
    const events = [];
    cross(u, i, 5);
    applyGates(u, gates, createRng(6), events);
    expect(u.count).toBe(2);
    // Run more steps with everyone walking forward: no extra spawns.
    for (let s = 0; s < 5; s++) {
      for (let k = 0; k < u.count; k++) {
        u.prevZ[k] = u.z[k];
        u.z[k] += 0.1;
      }
      applyGates(u, gates, createRng(6), events);
    }
    expect(u.count).toBe(2);
    expect(events).toHaveLength(1);
    // Clones inherit the mask with the crossing bit set.
    const bit = (1 << 0) >>> 0;
    for (let k = 0; k < u.count; k++) {
      expect((u.gateMask[k] & bit) !== 0).toBe(true);
    }
  });

  it('enemy units ignore gates entirely', () => {
    const u = createUnits(100);
    const enemy = spawnUnit(u, TEAM.ENEMY, UTYPE.GRUNT, 0, 0);
    const gates = createGates([mulGate()]);
    const events = [];
    cross(u, enemy, 5);
    applyGates(u, gates, createRng(7), events);
    expect(u.count).toBe(1); // no clones
    expect(events).toHaveLength(0);
    expect(u.gateMask[enemy]).toBe(0); // mask untouched
  });

  it('respects the gate width (<= width/2 triggers, beyond does not)', () => {
    const u = createUnits(100);
    const gates = createGates([mulGate({ width: 2 })]); // spans x in [-1, 1]
    const events = [];
    const edge = spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, 1, 0); // exactly on the edge
    const outside = spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, 1.5, 0); // beyond
    cross(u, edge, 5);
    cross(u, outside, 5);
    applyGates(u, gates, createRng(8), events);
    expect(events).toHaveLength(1); // only the edge unit triggered
    expect(aliveCount(u, TEAM.PLAYER)).toBe(3); // 2 units + 1 clone
  });

  it('clones spawn just past the gate, jittered in x, clamped to the lane', () => {
    const u = createUnits(100);
    const i = spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, LANE_HALF_WIDTH - 0.1, 0);
    // Gate near the lane edge so the clone's jittered x would overflow
    // without clamping: spans x in [4.5, 6.5], unit at 5.9 is inside.
    const gates = createGates([mulGate({ x: 5.5 })]);
    applyGates(u, gates, createRng(9), []);
    cross(u, i, 5);
    applyGates(u, gates, createRng(9), []);
    const clone = u.count - 1;
    expect(u.z[clone]).toBeGreaterThan(5);
    expect(u.z[clone]).toBeLessThan(5.3);
    expect(u.x[clone]).toBeLessThanOrEqual(LANE_HALF_WIDTH);
    expect(u.x[clone]).toBeGreaterThanOrEqual(-LANE_HALF_WIDTH);
  });
});

describe('add gate recharge', () => {
  it('ignores crossings while recharging and works again after ADD_RECHARGE', () => {
    const u = createUnits(200);
    const gates = createGates([{ id: 0, x: 0, z: 5, width: 2, op: 'add', value: 10 }]);
    const rng = createRng(10);
    const events = [];

    const a = spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, 0, 0);
    cross(u, a, 5);
    applyGates(u, gates, rng, events);
    expect(aliveCount(u, TEAM.PLAYER)).toBe(11);

    // Immediate second crossing: passes unchanged, no event.
    const b = spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, 0, 0);
    cross(u, b, 5);
    applyGates(u, gates, rng, events);
    expect(aliveCount(u, TEAM.PLAYER)).toBe(12);
    expect(events).toHaveLength(1);

    // Tick past the recharge, then cross again: triggers.
    for (let s = 0; s < Math.ceil(ADD_RECHARGE / DT) + 1; s++) {
      applyGates(u, gates, rng, events);
    }
    expect(gates[0].recharge).toBe(0);
    const c = spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, 0, 0);
    cross(u, c, 5);
    applyGates(u, gates, rng, events);
    expect(aliveCount(u, TEAM.PLAYER)).toBe(23); // 12 + c + 10 clones
    expect(events.filter((e) => e.type === EVENTS.GATE_PASSED)).toHaveLength(2);
  });
});

describe('wear-out', () => {
  it('mul x3 with uses 4 steps to x2, then dies', () => {
    const u = createUnits(500);
    const gates = createGates([mulGate({ value: 3, uses: 4 })]);
    const rng = createRng(11);
    const events = [];

    const crossOne = () => {
      const [i] = spawnGrunts(u, 1);
      cross(u, i, 5);
      applyGates(u, gates, rng, events);
    };

    for (let k = 0; k < 4; k++) crossOne();
    expect(gates[0].alive).toBe(true);
    expect(gates[0].value).toBe(2);
    expect(gates[0].processed).toBe(0);
    const worn1 = events.filter((e) => e.type === EVENTS.GATE_WORN);
    expect(worn1).toHaveLength(1);
    expect(worn1[0]).toEqual({ type: EVENTS.GATE_WORN, gateId: 0, newValue: 2 });

    for (let k = 0; k < 4; k++) crossOne();
    expect(gates[0].alive).toBe(false);
    expect(gates[0].value).toBe(0);
    const worn = events.filter((e) => e.type === EVENTS.GATE_WORN);
    expect(worn).toHaveLength(2);
    expect(worn[1]).toEqual({ type: EVENTS.GATE_WORN, gateId: 0, newValue: 0 });

    // A dead gate does nothing more.
    const before = events.length;
    crossOne();
    expect(events).toHaveLength(before);
  });

  it('clones do not count toward wear; add gates wear even while recharging', () => {
    const u = createUnits(500);
    const gates = createGates([{ id: 0, x: 0, z: 5, width: 2, op: 'add', value: 10, uses: 2 }]);
    const rng = createRng(12);
    const events = [];

    // Two distinct units cross within the recharge window: the gate wears.
    const a = spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, 0, 0);
    cross(u, a, 5);
    applyGates(u, gates, rng, events);
    const b = spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, 0, 0);
    const countBefore = u.count;
    cross(u, b, 5);
    applyGates(u, gates, rng, events);
    // value 10 is the first tier: after 2 processed crossings it steps to 5.
    expect(gates[0].value).toBe(5);
    expect(gates[0].alive).toBe(true);
    expect(gates[0].processed).toBe(0);
    expect(events.filter((e) => e.type === EVENTS.GATE_WORN)).toHaveLength(1);
    // The recharging crossing spawned nothing new.
    expect(u.count).toBe(countBefore);
  });

  it('a gate without uses never wears out', () => {
    const u = createUnits(500);
    const gates = createGates([mulGate({ value: 3 })]);
    const rng = createRng(13);
    const events = [];
    for (let k = 0; k < 10; k++) {
      const [i] = spawnGrunts(u, 1);
      cross(u, i, 5);
      applyGates(u, gates, rng, events);
    }
    expect(gates[0].alive).toBe(true);
    expect(gates[0].value).toBe(3);
    expect(events.some((e) => e.type === EVENTS.GATE_WORN)).toBe(false);
  });
});

describe('giant rules', () => {
  it('mul spawns giant clones capped by MAX_GIANTS', () => {
    const u = createUnits(100);
    // Five giants already live; one more crosses x2 -> one clone, total 6.
    for (let k = 0; k < 4; k++) spawnUnit(u, TEAM.PLAYER, UTYPE.GIANT, 0, -1);
    const walker = spawnUnit(u, TEAM.PLAYER, UTYPE.GIANT, 0, 0);
    const gates = createGates([mulGate()]);
    const events = [];
    cross(u, walker, 5);
    applyGates(u, gates, createRng(14), events);
    expect(aliveGiants(u)).toBe(6);
    expect(u.type[u.count - 1]).toBe(UTYPE.GIANT);
    expect(events).toHaveLength(1);
    expect(events[0].delta).toBe(1);
  });

  it('mul never pushes live giants above MAX_GIANTS', () => {
    const u = createUnits(100);
    // Five giants live; the walker makes six = MAX_GIANTS, so x3 has no room.
    for (let k = 0; k < MAX_GIANTS - 1; k++) spawnUnit(u, TEAM.PLAYER, UTYPE.GIANT, 0, -1);
    const walker = spawnUnit(u, TEAM.PLAYER, UTYPE.GIANT, 0, 0);
    const gates = createGates([mulGate({ value: 3 })]);
    const events = [];
    cross(u, walker, 5);
    applyGates(u, gates, createRng(15), events);
    expect(aliveGiants(u)).toBe(MAX_GIANTS); // no room: no clones, no event
    expect(events).toHaveLength(0);
  });

  it('add passes a giant unchanged: no clones, no recharge, no wear', () => {
    const u = createUnits(100);
    const giant = spawnUnit(u, TEAM.PLAYER, UTYPE.GIANT, 0, 0);
    const gates = createGates([
      { id: 0, x: 0, z: 5, width: 2, op: 'add', value: 10, uses: 1 },
    ]);
    const events = [];
    cross(u, giant, 5);
    applyGates(u, gates, createRng(16), events);
    expect(u.count).toBe(1);
    expect(gates[0].recharge).toBe(0);
    expect(gates[0].processed).toBe(0); // not processed at all
    expect(gates[0].alive).toBe(true);
    expect(events).toHaveLength(0);
  });

  it('sub and div deal GIANT_GATE_DAMAGE instead of killing', () => {
    const u = createUnits(100);
    const giant = spawnUnit(u, TEAM.PLAYER, UTYPE.GIANT, 0, 0);
    const gates = createGates([
      { id: 0, x: 0, z: 5, width: 2, op: 'sub', value: 5 },
      { id: 1, x: 0, z: 20, width: 2, op: 'div', value: 2 },
    ]);
    const events = [];
    cross(u, giant, 5);
    applyGates(u, gates, createRng(17), events);
    expect(u.hp[giant]).toBe(UNIT_STATS[UTYPE.GIANT].hp - GIANT_GATE_DAMAGE);
    expect(gates[0].counter).toBe(5); // counter untouched for giants
    expect(gates[0].alive).toBe(true);
    expect(events).toHaveLength(0);

    cross(u, giant, 20);
    applyGates(u, gates, createRng(17), events);
    expect(u.hp[giant]).toBe(UNIT_STATS[UTYPE.GIANT].hp - 2 * GIANT_GATE_DAMAGE);
    expect(gates[1].counter).toBe(0);
    expect(events).toHaveLength(0);
  });

  it('enough sub crossings still kill a giant', () => {
    const u = createUnits(100);
    const giant = spawnUnit(u, TEAM.PLAYER, UTYPE.GIANT, 0, 0);
    const gates = createGates([{ id: 0, x: 0, z: 5, width: 2, op: 'sub', value: 99 }]);
    const hp = UNIT_STATS[UTYPE.GIANT].hp;
    const hits = Math.ceil(hp / GIANT_GATE_DAMAGE);
    for (let k = 0; k < hits; k++) {
      u.z[giant] = 0;
      u.prevZ[giant] = 0;
      // Re-arm the mask so the giant can cross the same gate repeatedly.
      u.gateMask[giant] = 0;
      cross(u, giant, 5);
      applyGates(u, gates, createRng(18), []);
    }
    expect(u.hp[giant]).toBe(0);
  });
});

describe('updateGates (moving gates)', () => {
  it('oscillates x around baseX while alive', () => {
    const gates = createGates([
      { id: 0, x: 1, z: 5, width: 2, op: 'mul', value: 2, move: { amp: 2, speed: 1.2 } },
    ]);
    updateGates(gates, 0);
    expect(gates[0].x).toBeCloseTo(1, 10);
    updateGates(gates, Math.PI / (2 * 1.2)); // quarter period: sin = 1
    expect(gates[0].x).toBeCloseTo(3, 10);
    updateGates(gates, Math.PI / 1.2); // half period: sin = 0
    expect(gates[0].x).toBeCloseTo(1, 10);
    updateGates(gates, (3 * Math.PI) / (2 * 1.2)); // sin = -1
    expect(gates[0].x).toBeCloseTo(-1, 10);
  });

  it('dead and static gates hold their x', () => {
    const gates = createGates([
      { id: 0, x: 1, z: 5, width: 2, op: 'mul', value: 2, move: { amp: 2, speed: 1.2 } },
      { id: 1, x: -3, z: 9, width: 2, op: 'add', value: 5 },
    ]);
    gates[0].alive = false;
    gates[0].x = 2.5; // last position before dying
    updateGates(gates, 1.23);
    expect(gates[0].x).toBe(2.5);
    expect(gates[1].x).toBe(-3);
  });

  it('updateGates never touches recharge timers', () => {
    const gates = createGates([{ id: 0, x: 0, z: 5, width: 2, op: 'add', value: 10 }]);
    gates[0].recharge = 0.7;
    updateGates(gates, 5);
    expect(gates[0].recharge).toBe(0.7);
  });
});

describe('capacity', () => {
  it('a full store stops spawning: x3 gate with capacity 50 stays <= 50', () => {
    const u = createUnits(50);
    // 20 crossers x3 would want 60 units: the store must cap at 50.
    const slots = spawnGrunts(u, 20);
    const gates = createGates([mulGate({ value: 3 })]);
    const events = [];
    for (const i of slots) cross(u, i, 5);
    applyGates(u, gates, createRng(19), events);
    expect(u.count).toBe(50);
    expect(aliveCount(u, TEAM.PLAYER)).toBeLessThanOrEqual(50);
    // More crossings cannot exceed capacity either.
    for (let s = 0; s < 20; s++) {
      for (let k = 0; k < u.count; k++) {
        u.prevZ[k] = u.z[k];
        u.z[k] += 1;
      }
      applyGates(u, gates, createRng(19), events);
    }
    expect(u.count).toBe(50);
  });
});

describe('gate id 31 (top mask bit)', () => {
  it('crosses, marks the mask and does not re-trigger', () => {
    const u = createUnits(100);
    const [i] = spawnGrunts(u, 1);
    const gates = createGates([
      { id: 31, x: 0, z: 5, width: 2, op: 'mul', value: 2 },
    ]);
    const events = [];
    cross(u, i, 5);
    applyGates(u, gates, createRng(20), events);
    expect(aliveCount(u, TEAM.PLAYER)).toBe(2);
    expect(events).toHaveLength(1);
    expect((u.gateMask[i] & ((1 << 31) >>> 0)) !== 0).toBe(true);
    // Crossing again must not re-trigger (the & result is a negative int32).
    u.z[i] = 1;
    u.prevZ[i] = 1;
    cross(u, i, 5);
    applyGates(u, gates, createRng(20), events);
    expect(aliveCount(u, TEAM.PLAYER)).toBe(2);
    expect(events).toHaveLength(1);
  });
});

describe('determinism', () => {
  it('same seed and inputs give identical results', () => {
    const run = () => {
      const u = createUnits(200);
      const slots = spawnGrunts(u, 6, 0, 0);
      const gates = createGates([
        mulGate({ value: 3 }),
        { id: 1, x: 2, z: 12, width: 3, op: 'add', value: 5 },
      ]);
      const rng = createRng(42);
      const events = [];
      for (const i of slots) cross(u, i, 5);
      applyGates(u, gates, rng, events);
      return { count: u.count, xs: Array.from(u.x.subarray(0, u.count)), events };
    };
    const a = run();
    const b = run();
    expect(a).toEqual(b);
  });
});

describe('gate order', () => {
  it('applies two gates crossed in one step front to back, whatever the level order', async () => {
    const { createGates, applyGates } = await import('../src/sim/gates.js');
    const { createUnits, spawnUnit } = await import('../src/sim/units.js');
    const { createRng } = await import('../src/sim/rng.js');
    const { TEAM, UTYPE } = await import('../src/contracts.js');
    // Level lists the far mul first; the near sub must still act first.
    const gates = createGates([
      { id: 1, x: 0, z: 20, width: 4, op: 'mul', value: 2 },
      { id: 0, x: 0, z: 10, width: 4, op: 'sub', value: 5 },
    ]);
    expect(gates.map((g) => g.id)).toEqual([0, 1]);
    const u = createUnits(10);
    const i = spawnUnit(u, TEAM.PLAYER, UTYPE.GRUNT, 0, 0);
    u.prevZ[i] = 0;
    u.z[i] = 25;
    applyGates(u, gates, createRng(1), []);
    expect(u.hp[i]).toBe(0);
    expect(u.count).toBe(1); // no clone from the mul
  });
});

