/**
 * Level index: the 10 hand-made levels in id order.
 * Owner: T9.
 */
import level01 from './level01.json';
import level02 from './level02.json';
import level03 from './level03.json';
import level04 from './level04.json';
import level05 from './level05.json';
import level06 from './level06.json';
import level07 from './level07.json';
import level08 from './level08.json';
import level09 from './level09.json';
import level10 from './level10.json';

/**
 * All levels in id order (1..10).
 *
 * @type {import('../contracts.js').Level[]}
 */
export const LEVELS = [
  level01,
  level02,
  level03,
  level04,
  level05,
  level06,
  level07,
  level08,
  level09,
  level10,
];

/**
 * Find the level with the given id.
 *
 * @param {number} id Level id (1-based).
 * @returns {import('../contracts.js').Level|null} The level, or null when missing.
 */
export function getLevel(id) {
  for (const level of LEVELS) {
    if (level.id === id) {
      return level;
    }
  }
  return null;
}
