import { describe, expect, it } from 'vitest';
import { rowsFor, windowFrom } from '../geometry.ts';

describe('rowsFor', () => {
  it('shows what fits above the thumbs, between five and eleven rows', () => {
    expect(rowsFor(400)).toBe(5);
    expect(rowsFor(600)).toBe(7);
    expect(rowsFor(844)).toBe(11);
    expect(rowsFor(3000)).toBe(11);
  });
});

describe('windowFrom', () => {
  it('first puts the marked row in the middle, never past an end', () => {
    expect(windowFrom(20, 9, 0)).toBe(0);
    expect(windowFrom(20, 9, 10)).toBe(6);
    expect(windowFrom(20, 9, 19)).toBe(11);
    expect(windowFrom(3, 3, 2)).toBe(0);
  });

  it('then stays put while the marked row is clear of its ends', () => {
    for (const marked of [3, 4, 5, 6, 7, 8, 9]) {
      expect(windowFrom(20, 9, marked, 2)).toBe(2);
    }
  });

  it('scrolls only as far as keeps a row in sight past the marked one', () => {
    expect(windowFrom(20, 9, 10, 2)).toBe(3);
    expect(windowFrom(20, 9, 2, 2)).toBe(1);
    expect(windowFrom(20, 9, 19, 10)).toBe(11);
    expect(windowFrom(20, 9, 0, 1)).toBe(0);
  });
});
