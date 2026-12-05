/**
 * Sample level for the T4 world debug page (?debug=world).
 * Owner: T4.
 *
 * §4.5-shaped level with 4 gates (one per op: mul, add, sub, div), one moving
 * gate, one gate with `uses` wear-out, and ~20 props beside the lane.
 */

/**
 * @type {import('../contracts.js').Level} Sample level for debug/world.js.
 */
export const sampleLevel = {
  id: 1,
  name: 'Debug Meadow',
  fortHp: 50,
  keepHp: 80,
  keepSpawn: { every: 5, count: 2, type: 'GRUNT' },
  gates: [
    { id: 0, x: -2.5, z: 14, width: 3, op: 'mul', value: 2 },
    {
      id: 1,
      x: 2.5,
      z: 26,
      width: 3,
      op: 'add',
      value: 10,
      move: { amp: 2, speed: 1.2 },
      uses: 40,
    },
    { id: 2, x: -2, z: 38, width: 2.5, op: 'sub', value: 5 },
    { id: 3, x: 2, z: 48, width: 2.5, op: 'div', value: 2 },
  ],
  waves: [],
  props: [
    { model: 'tree-small', x: -8.5, z: 4 },
    { model: 'detail-tree', x: 8, z: 6 },
    { model: 'rocks-small', x: -7.5, z: 10 },
    { model: 'detail-tree-large', x: 10.5, z: 12 },
    { model: 'tree-small', x: 7.5, z: 16 },
    { model: 'rocks-large', x: -9.5, z: 18 },
    { model: 'detail-tree', x: -8, z: 22 },
    { model: 'tree-small', x: 9, z: 24 },
    { model: 'rocks-small', x: 7.2, z: 29 },
    { model: 'detail-tree-large', x: -10, z: 31 },
    { model: 'tree-small', x: -7.8, z: 35 },
    { model: 'detail-tree', x: 8.6, z: 37 },
    { model: 'rocks-large', x: 10, z: 41 },
    { model: 'detail-tree-large', x: -9, z: 43 },
    { model: 'rocks-small', x: -7.4, z: 46 },
    { model: 'tree-small', x: 7.8, z: 49 },
    { model: 'detail-tree', x: -8.4, z: 52 },
    { model: 'rocks-large', x: 9.4, z: 54 },
    { model: 'detail-tree-large', x: 11, z: 57 },
    { model: 'tree-small', x: -11, z: 58 },
  ],
  note: 'T4 debug level: one gate per op, a moving add gate with uses, props on both sides.',
};
