/**
 * Swarmgate frozen contracts (M0).
 *
 * Constants and JSDoc types only. This module exports no callables.
 * Frozen after M0: changes need an approved PR (see PLAN §3).
 */

// ---------------------------------------------------------------------------
// §4.1 Constants
// ---------------------------------------------------------------------------

/** Fixed simulation timestep, in seconds. */
export const DT = 1 / 60;

/** Maximum live units, both teams combined. */
export const MAX_UNITS = 3000;

/** World x is clamped to [-LANE_HALF_WIDTH, LANE_HALF_WIDTH]. */
export const LANE_HALF_WIDTH = 6;

/** Fort line is at z = 0, the keep is at z = LANE_LENGTH. */
export const LANE_LENGTH = 60;

/** Z position of the cannon (just below the fort line). */
export const CANNON_Z = -1;

/** Units fired per second while the fire button is held. */
export const FIRE_RATE = 6;

/** Surge meter points needed to fire one giant. */
export const SURGE_COST = 40;

/** Spatial hash cell size in world units. */
export const CELL_SIZE = 1;

/** Melee contact radius added to unit radii in combat. */
export const COMBAT_RADIUS = 0.45;

/** Clamp on units spawned by a single gate pass. */
export const MAX_SPAWN_PER_GATE_PASS = 30;

/** Maximum live giants (both teams). */
export const MAX_GIANTS = 6;

/** Seconds an add gate stays spent after triggering. */
export const ADD_RECHARGE = 1.5;

/** Damage sub/div gates deal to a giant instead of killing it. */
export const GIANT_GATE_DAMAGE = 10;

/** Team ids. */
export const TEAM = Object.freeze({ PLAYER: 0, ENEMY: 1 });

/** Unit type ids. */
export const UTYPE = Object.freeze({ GRUNT: 0, GIANT: 1 });

/** Per-type base stats: hp, speed (world units per second), radius. */
export const UNIT_STATS = Object.freeze({
  [UTYPE.GRUNT]: Object.freeze({ hp: 1, speed: 4.0, radius: 0.25 }),
  [UTYPE.GIANT]: Object.freeze({ hp: 40, speed: 2.0, radius: 0.9 }),
});

// ---------------------------------------------------------------------------
// §4.4 Event names (exact `type` strings placed on SimEvent)
// ---------------------------------------------------------------------------

/** Exact event type strings for the sim.events queue. */
export const EVENTS = Object.freeze({
  FIRED: 'fired',
  GATE_PASSED: 'gatePassed',
  GATE_WORN: 'gateWorn',
  CLASH: 'clash',
  KEEP_HIT: 'keepHit',
  FORT_HIT: 'fortHit',
  SURGE_READY: 'surgeReady',
  WON: 'won',
  LOST: 'lost',
});

// ---------------------------------------------------------------------------
// Gate operation set, level limits and wear-out tiers
// ---------------------------------------------------------------------------

/** Gate ops allowed in level JSON. */
export const GATE_OPS = Object.freeze(['mul', 'add', 'sub', 'div']);

/** Maximum gates per level (ids 0..31, one bit per gate in Units.gateMask). */
export const MAX_GATES = 32;

/**
 * Wear-out tiers per op. A gate with `uses: N` steps to the next tier every
 * N processed crossings, then dies. E.g. mul ×3 → ×2 → dead.
 */
export const WEAR_TIERS = Object.freeze({
  mul: Object.freeze([3, 2]),
  add: Object.freeze([10, 5]),
});

// ---------------------------------------------------------------------------
// §4.2 Unit store layout
// ---------------------------------------------------------------------------

/**
 * @typedef {object} Units
 * @property {number} count Live slots are 0..count-1 (kept packed by compact).
 * @property {number} capacity Allocated slots (length of every typed array).
 * @property {number} nextId Next id spawnUnit assigns (starts at 1, only increases).
 * @property {Float32Array} x World x per slot.
 * @property {Float32Array} z World z per slot.
 * @property {Float32Array} prevZ Z at the previous step (for gate crossing tests).
 * @property {Float32Array} hp Hit points per slot (hp <= 0 means dead).
 * @property {Uint8Array} team TEAM.PLAYER or TEAM.ENEMY per slot.
 * @property {Uint8Array} type UTYPE.GRUNT or UTYPE.GIANT per slot.
 * @property {Uint32Array} gateMask Bit i set = already passed gate id i.
 * @property {Uint32Array} id Stable id per slot (for interpolation and giants).
 */

// ---------------------------------------------------------------------------
// §4.3 Sim API types
// ---------------------------------------------------------------------------

/**
 * @typedef {object} InputState
 * @property {number} aimX Cannon target x in world units (clamped by the sim).
 * @property {boolean} firing True while the fire button is held.
 * @property {boolean} surge True on the frame a surge (giant) is requested.
 */

/**
 * @typedef {object} SimEvent
 * @property {string} type One of the EVENTS strings.
 * @property {*} [k] Extra payload fields depend on the event type (see §4.4).
 */

/**
 * @typedef {object} SimStats
 * @property {number} fired Total units fired by the player cannon.
 * @property {number} peakPlayerCount Highest live player-unit count seen.
 */

/**
 * @typedef {object} SimState
 * @property {number} time Sim time in seconds (advances by DT per step).
 * @property {Units} units Live unit store for both teams.
 * @property {Gate[]} gates Runtime gate objects for the level.
 * @property {number} cannonX Current cannon x in world units.
 * @property {number} fortHp Current fort hit points.
 * @property {number} fortHpMax Fort hit points at level start.
 * @property {number} keepHp Current keep hit points.
 * @property {number} keepHpMax Keep hit points at level start.
 * @property {number} surge Current surge meter charge.
 * @property {'playing'|'won'|'lost'} status Level outcome.
 * @property {SimStats} stats Running counters for score and stars.
 */

/**
 * @typedef {object} Sim
 * @property {SimState} state Mutable simulation state (render reads, sim writes).
 * @property {SimEvent[]} events Queue drained once per frame by main.js.
 */

/**
 * @typedef {object} Gate
 * @property {number} id Gate id, 0..31 and unique within the level.
 * @property {number} x Current center x in world units (moves for moving gates).
 * @property {number} baseX Rest center x (moving gates oscillate around this).
 * @property {number} z Center z in world units.
 * @property {number} width Panel width in world units.
 * @property {'mul'|'add'|'sub'|'div'} op Gate operation.
 * @property {number} value Op value (multiplier k, bonus n, absorb n, divisor k).
 * @property {{amp: number, speed: number}} [move] Optional oscillation params.
 * @property {number} [uses] Optional wear-out: crossings counted per value tier.
 * @property {number} processed Crossings counted toward wear-out (clones excluded).
 * @property {number} recharge Add gates: seconds left until active again (0 = ready).
 * @property {number} counter Sub: absorptions left; div: position in the 1-of-k cycle.
 * @property {boolean} alive False once the gate is spent or broken.
 */

// ---------------------------------------------------------------------------
// §4.5 Level JSON schema types
// ---------------------------------------------------------------------------

/**
 * @typedef {object} LevelMove
 * @property {number} amp Oscillation amplitude in world x units.
 * @property {number} speed Oscillation speed (radians per second).
 */

/**
 * @typedef {object} LevelGate
 * @property {number} id Gate id, 0..31 and unique within the level.
 * @property {number} x Center x in world units.
 * @property {number} z Center z in world units.
 * @property {number} width Panel width in world units.
 * @property {'mul'|'add'|'sub'|'div'} op Gate operation.
 * @property {number} value Op value (multiplier k, bonus n, absorb n, divisor k).
 * @property {LevelMove} [move] Optional oscillation params.
 * @property {number} [uses] Optional wear-out: crossings counted per value tier.
 */

/**
 * @typedef {object} LevelWave
 * @property {number} t Spawn time in seconds.
 * @property {number} count Units to spawn.
 * @property {'GRUNT'|'GIANT'} type Unit type name.
 * @property {number} x Center x of the spawn line.
 * @property {number} spread Half-width of the spawn line around x.
 */

/**
 * @typedef {object} LevelProp
 * @property {string} model Kenney model file stem in kebab-case, e.g. `tree-small` (PLAN §4.5).
 *   Not an ASSET_URLS key: the world builder maps the stem to a file.
 * @property {number} x World x of the prop.
 * @property {number} z World z of the prop.
 */

/**
 * @typedef {object} LevelKeepSpawn
 * @property {number} every Seconds between keep spawns.
 * @property {number} count Units per keep spawn.
 * @property {'GRUNT'|'GIANT'} type Unit type name.
 */

/**
 * @typedef {object} Level
 * @property {number} id Level number (1-based).
 * @property {string} name Display name.
 * @property {number} fortHp Player fort hit points.
 * @property {number} keepHp Enemy keep hit points.
 * @property {LevelKeepSpawn} [keepSpawn] Optional trickle spawn from the keep.
 * @property {LevelGate[]} gates Gate definitions (ids 0..31, unique).
 * @property {LevelWave[]} waves Timed enemy waves.
 * @property {LevelProp[]} [props] Decorative models beside the lane.
 * @property {string} [note] Design note (teaching goal of the level).
 */
