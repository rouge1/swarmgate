/**
 * Level loading and validation against the §4.5 schema.
 * Owner: T3. TODO(T3): implement real schema checks.
 */

/**
 * Parse and normalize a level JSON blob.
 * Owner: T3. TODO(T3): normalize type names and defaults.
 *
 * @param {import('../contracts.js').Level} json Raw level JSON.
 * @returns {import('../contracts.js').Level} The level (pass-through for now).
 */
export function loadLevel(json) {
  return json;
}

/**
 * Check a level against the schema in PLAN §4.5.
 * Owner: T3. TODO(T3): check ids, ops, ranges and wave times.
 *
 * @param {import('../contracts.js').Level} json Level to check.
 * @returns {{ ok: boolean, errors: string[] }} Result (always ok for now).
 */
export function validateLevel(json) {
  void json;
  return { ok: true, errors: [] };
}
