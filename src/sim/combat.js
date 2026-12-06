/**
 * Melee resolution: nearest-enemy contact damage, resolved by HP.
 * Owner: T2.
 *
 * For each live player unit (in index order, so the result is deterministic)
 * we gather nearby enemies from the spatial hash and fight the nearest one.
 * Both sides lose min(hpA, hpB); anything reduced to hp <= 0 is killed. A unit
 * with hp left keeps fighting further enemies until it dies or nothing is in
 * reach. `clash` events are capped at 20 per call.
 *
 * Allocation-free: the candidate buffer and every scratch value are created
 * once at module scope (sized MAX_UNITS) and reused. The only objects created
 * per call are the capped clash events pushed onto `events`.
 */
import { COMBAT_RADIUS, EVENTS, MAX_UNITS, TEAM, UNIT_STATS, UTYPE } from '../contracts.js';
import { killUnit } from './units.js';
import { queryNeighbors } from './spatialHash.js';

/** Maximum clash events emitted by a single resolveCombat call. */
const MAX_CLASH_EVENTS = 20;

/**
 * Broad-phase query radius: the largest possible contact reach, so a single
 * query is guaranteed to contain every enemy any attacker of any type can hit.
 * COMBAT_RADIUS + the two giant radii (giant vs giant).
 */
const QUERY_RADIUS = COMBAT_RADIUS + UNIT_STATS[UTYPE.GIANT].radius * 2;

/** Per-type radius lookup indexed by UTYPE id (flat, faster than UNIT_STATS). */
const RADIUS_BY_TYPE = [UNIT_STATS[UTYPE.GRUNT].radius, UNIT_STATS[UTYPE.GIANT].radius];

/** Scratch for one player unit's candidate list. Allocated once, reused. */
const candidates = new Int32Array(MAX_UNITS);

/**
 * Find the nearest living enemy of attacker i among the queried candidates.
 * In range means squared distance <= (COMBAT_RADIUS + radius(i) + radius(j))^2
 * (inclusive: a unit exactly at max reach is in range). Ties break on the
 * lowest candidate index. Dead and same-team slots are skipped.
 *
 * @param {import('../contracts.js').Units} u Unit store.
 * @param {Int32Array} cand Flat candidate indices (from queryNeighbors).
 * @param {number} candN Number of valid candidates.
 * @param {number} i Attacker index.
 * @param {number} radiusI Attacker radius.
 * @returns {number} Chosen enemy index, or -1 if none in range.
 */
function findNearestEnemy(u, cand, candN, i, radiusI) {
  const x = u.x;
  const z = u.z;
  const hp = u.hp;
  const team = u.team;
  const type = u.type;
  const ax = x[i];
  const az = z[i];
  const teamI = team[i];
  let bestJ = -1;
  let bestD2 = 0;
  for (let k = 0; k < candN; k++) {
    const j = cand[k];
    if (j === i) continue;
    if (team[j] === teamI) continue;
    if (hp[j] <= 0) continue;
    const reach = COMBAT_RADIUS + radiusI + RADIUS_BY_TYPE[type[j]];
    const dx = x[j] - ax;
    const dz = z[j] - az;
    const d2 = dx * dx + dz * dz;
    if (d2 > reach * reach) continue;
    if (bestJ < 0 || d2 < bestD2 || (d2 === bestD2 && j < bestJ)) {
      bestJ = j;
      bestD2 = d2;
    }
  }
  return bestJ;
}

/**
 * Run one combat pass over the unit store. Player units attack the nearest
 * enemy in reach; both lose min(hpA, hpB). Emits at most 20 clash events.
 * Does not compact — the caller (sim.js) compacts afterwards.
 *
 * @param {import('../contracts.js').Units} units Unit store.
 * @param {object} hash Rebuilt spatial hash.
 * @param {import('../contracts.js').SimEvent[]} events Queue to append to.
 */
export function resolveCombat(units, hash, events) {
  const n = units.count;
  const hp = units.hp;
  const team = units.team;
  const type = units.type;
  const x = units.x;
  const z = units.z;
  let clashCount = 0;

  for (let i = 0; i < n; i++) {
    if (hp[i] <= 0) continue;
    if (team[i] !== TEAM.PLAYER) continue;

    const radiusI = RADIUS_BY_TYPE[type[i]];
    const candN = queryNeighbors(hash, x[i], z[i], QUERY_RADIUS, candidates);

    // Keep fighting the nearest living enemy until i dies or nothing is in reach.
    while (hp[i] > 0) {
      const j = findNearestEnemy(units, candidates, candN, i, radiusI);
      if (j < 0) break;

      const d = hp[i] < hp[j] ? hp[i] : hp[j];
      hp[i] -= d;
      hp[j] -= d;
      if (hp[i] <= 0) killUnit(units, i);
      if (hp[j] <= 0) killUnit(units, j);

      if (clashCount < MAX_CLASH_EVENTS) {
        events.push({
          type: EVENTS.CLASH,
          x: (x[i] + x[j]) * 0.5,
          z: (z[i] + z[j]) * 0.5,
        });
        clashCount++;
      }
    }
  }
}
