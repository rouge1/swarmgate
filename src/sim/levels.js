/**
 * Level loading and validation against the §4.5 schema.
 * Owner: T3.
 */
import { GATE_OPS, LANE_HALF_WIDTH, LANE_LENGTH } from '../contracts.js';

/**
 * Unit type names allowed in waves and keepSpawn.
 */
const UNIT_TYPE_NAMES = ['GRUNT', 'GIANT'];

/**
 * Check that a value is a finite number.
 *
 * @param {*} v Value to check.
 * @returns {boolean} True for finite numbers only.
 */
function isFiniteNumber(v) {
  return typeof v === 'number' && Number.isFinite(v);
}

/**
 * Validate the gates array, appending field-pathed errors.
 *
 * @param {Array} gates Gate definitions.
 * @param {string[]} errors Error list to append to.
 */
function validateGates(gates, errors) {
  const seenIds = [];
  for (let i = 0; i < gates.length; i++) {
    const path = 'gates[' + i + ']';
    const g = gates[i];
    if (g === null || typeof g !== 'object' || Array.isArray(g)) {
      errors.push(path + ': must be an object');
      continue;
    }
    if (!Number.isInteger(g.id) || g.id < 0 || g.id > 31) {
      errors.push(path + '.id: must be an integer 0-31');
    } else if (seenIds.indexOf(g.id) !== -1) {
      errors.push(path + '.id: duplicate gate id ' + g.id);
    } else {
      seenIds.push(g.id);
    }
    if (!isFiniteNumber(g.x) || g.x < -LANE_HALF_WIDTH || g.x > LANE_HALF_WIDTH) {
      errors.push(path + '.x: must be a number within the lane');
    }
    if (!isFiniteNumber(g.z) || g.z <= 0 || g.z >= LANE_LENGTH) {
      errors.push(path + '.z: must be in (0, LANE_LENGTH)');
    }
    if (!isFiniteNumber(g.width) || g.width <= 0) {
      errors.push(path + '.width: must be > 0');
    }
    if (GATE_OPS.indexOf(g.op) === -1) {
      errors.push(path + '.op: must be one of ' + GATE_OPS.join('|'));
    }
    if (!Number.isInteger(g.value)) {
      errors.push(path + '.value: must be an integer');
    } else if (g.op === 'mul' || g.op === 'div') {
      if (g.value < 2) {
        errors.push(path + '.value: must be >= 2 for ' + g.op);
      }
    } else if (g.op === 'add' || g.op === 'sub') {
      if (g.value < 1) {
        errors.push(path + '.value: must be >= 1 for ' + g.op);
      }
    } else if (g.value < 1) {
      errors.push(path + '.value: must be >= 1');
    }
    if (g.move !== undefined) {
      if (g.move === null || typeof g.move !== 'object' || Array.isArray(g.move)) {
        errors.push(path + '.move: must be an object');
      } else {
        if (!isFiniteNumber(g.move.amp) || g.move.amp < 0) {
          errors.push(path + '.move.amp: must be >= 0');
        }
        if (!isFiniteNumber(g.move.speed) || g.move.speed <= 0) {
          errors.push(path + '.move.speed: must be > 0');
        }
      }
    }
    if (g.uses !== undefined && (!Number.isInteger(g.uses) || g.uses < 1)) {
      errors.push(path + '.uses: must be an integer >= 1');
    }
  }
}

/**
 * Validate the waves array, appending field-pathed errors.
 *
 * @param {Array} waves Wave definitions.
 * @param {string[]} errors Error list to append to.
 */
function validateWaves(waves, errors) {
  for (let i = 0; i < waves.length; i++) {
    const path = 'waves[' + i + ']';
    const w = waves[i];
    if (w === null || typeof w !== 'object' || Array.isArray(w)) {
      errors.push(path + ': must be an object');
      continue;
    }
    if (!isFiniteNumber(w.t) || w.t < 0) {
      errors.push(path + '.t: must be >= 0');
    }
    if (!Number.isInteger(w.count) || w.count < 1) {
      errors.push(path + '.count: must be an integer >= 1');
    }
    if (UNIT_TYPE_NAMES.indexOf(w.type) === -1) {
      errors.push(path + '.type: must be GRUNT or GIANT');
    }
    if (!isFiniteNumber(w.x)) {
      errors.push(path + '.x: must be a number');
    }
    if (!isFiniteNumber(w.spread) || w.spread < 0) {
      errors.push(path + '.spread: must be >= 0');
    }
  }
}

/**
 * Validate the optional keepSpawn blob, appending field-pathed errors.
 *
 * @param {*} ks keepSpawn value.
 * @param {string[]} errors Error list to append to.
 */
function validateKeepSpawn(ks, errors) {
  if (ks === null || typeof ks !== 'object' || Array.isArray(ks)) {
    errors.push('keepSpawn: must be an object');
    return;
  }
  if (!isFiniteNumber(ks.every) || ks.every <= 0) {
    errors.push('keepSpawn.every: must be > 0');
  }
  if (!Number.isInteger(ks.count) || ks.count < 1) {
    errors.push('keepSpawn.count: must be an integer >= 1');
  }
  if (UNIT_TYPE_NAMES.indexOf(ks.type) === -1) {
    errors.push('keepSpawn.type: must be GRUNT or GIANT');
  }
}

/**
 * Validate the optional props array, appending field-pathed errors.
 *
 * @param {Array} props Prop definitions.
 * @param {string[]} errors Error list to append to.
 */
function validateProps(props, errors) {
  for (let i = 0; i < props.length; i++) {
    const path = 'props[' + i + ']';
    const p = props[i];
    if (p === null || typeof p !== 'object' || Array.isArray(p)) {
      errors.push(path + ': must be an object');
      continue;
    }
    if (typeof p.model !== 'string' || p.model.length === 0) {
      errors.push(path + '.model: must be a non-empty string');
    }
    if (!isFiniteNumber(p.x)) {
      errors.push(path + '.x: must be a number');
    }
    if (!isFiniteNumber(p.z)) {
      errors.push(path + '.z: must be a number');
    }
  }
}

/**
 * Check a level against the schema in PLAN §4.5. Error messages name the
 * field path, e.g. `gates[1].op`.
 *
 * @param {import('../contracts.js').Level} json Level to check.
 * @returns {{ ok: boolean, errors: string[] }} Result.
 */
export function validateLevel(json) {
  const errors = [];
  if (json === null || typeof json !== 'object' || Array.isArray(json)) {
    return { ok: false, errors: ['level: must be an object'] };
  }
  if (!Number.isInteger(json.id) || json.id < 1) {
    errors.push('id: must be an integer >= 1');
  }
  if (typeof json.name !== 'string' || json.name.length === 0) {
    errors.push('name: must be a non-empty string');
  }
  if (!isFiniteNumber(json.fortHp) || json.fortHp <= 0) {
    errors.push('fortHp: must be a number > 0');
  }
  if (!isFiniteNumber(json.keepHp) || json.keepHp <= 0) {
    errors.push('keepHp: must be a number > 0');
  }
  if (!Array.isArray(json.gates)) {
    errors.push('gates: must be an array');
  } else {
    validateGates(json.gates, errors);
  }
  if (json.waves === undefined) {
    // Optional: loadLevel fills waves: [].
  } else if (!Array.isArray(json.waves)) {
    errors.push('waves: must be an array');
  } else {
    validateWaves(json.waves, errors);
  }
  if (json.keepSpawn !== undefined) {
    validateKeepSpawn(json.keepSpawn, errors);
  }
  if (json.props === undefined) {
    // Optional: loadLevel fills props: [].
  } else if (!Array.isArray(json.props)) {
    errors.push('props: must be an array');
  } else {
    validateProps(json.props, errors);
  }
  if (json.note !== undefined && typeof json.note !== 'string') {
    errors.push('note: must be a string');
  }
  return { ok: errors.length === 0, errors };
}

/**
 * Parse and normalize a level JSON blob: validate, then return a deep copy
 * with `waves: []` and `props: []` defaults filled in. Throws listing every
 * validation error when the level is invalid.
 *
 * @param {import('../contracts.js').Level} json Raw level JSON.
 * @returns {import('../contracts.js').Level} Normalized deep copy.
 */
export function loadLevel(json) {
  const result = validateLevel(json);
  if (!result.ok) {
    throw new Error('Invalid level: ' + result.errors.join('; '));
  }
  const copy = JSON.parse(JSON.stringify(json));
  if (copy.waves === undefined) {
    copy.waves = [];
  }
  if (copy.props === undefined) {
    copy.props = [];
  }
  return copy;
}
