import { describe, expect, it } from 'vitest';
import { createRng } from '../src/sim/rng.js';

describe('createRng', () => {
  it('gives the same sequence for the same seed', () => {
    const a = createRng(12345);
    const b = createRng(12345);
    for (let i = 0; i < 200; i++) {
      expect(a.next()).toBe(b.next());
    }
    const c = createRng(7);
    const d = createRng(7);
    for (let i = 0; i < 50; i++) {
      expect(c.int(1, 6)).toBe(d.int(1, 6));
      expect(c.range(-10, 10)).toBe(d.range(-10, 10));
    }
  });

  it('gives different streams for different seeds', () => {
    const a = createRng(1);
    const b = createRng(2);
    let differs = false;
    for (let i = 0; i < 10; i++) {
      if (a.next() !== b.next()) {
        differs = true;
        break;
      }
    }
    expect(differs).toBe(true);
  });

  it('keeps next() in [0, 1) over 10,000 draws', () => {
    const rng = createRng(999);
    for (let i = 0; i < 10000; i++) {
      const v = rng.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('int() bounds are inclusive and hit both ends', () => {
    const rng = createRng(2026);
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < 10000; i++) {
      const v = rng.int(3, 9);
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(9);
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    expect(lo).toBe(3);
    expect(hi).toBe(9);
  });

  it('range() stays in [min, max)', () => {
    const rng = createRng(42);
    for (let i = 0; i < 5000; i++) {
      const v = rng.range(-2.5, 7.5);
      expect(v).toBeGreaterThanOrEqual(-2.5);
      expect(v).toBeLessThan(7.5);
    }
  });

  it('state() is deterministic and numeric', () => {
    const a = createRng(5);
    const b = createRng(5);
    expect(a.state()).toBe(b.state());
    a.next();
    b.next();
    expect(a.state()).toBe(b.state());
    expect(typeof a.state()).toBe('number');
  });
});
