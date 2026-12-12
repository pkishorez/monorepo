import { describe, expect, it } from 'vitest';
import { freshness } from '../index.ts';

const at = new Date(2026, 10, 12, 18, 0).getTime();
const MINUTE = 60_000;

describe('freshness', () => {
  it('says how long ago, with the number and its unit kept together', () => {
    expect(freshness(at, at + 20_000)).toBe('just now');
    expect(freshness(at, at + 4 * MINUTE)).toBe('4 min ago');
    expect(freshness(at, at + 3 * 60 * MINUTE)).toBe('3 h ago');
  });

  it('names the day once it is another one', () => {
    const nextMorning = new Date(2026, 10, 13, 9, 0).getTime();
    const monday = new Date(2026, 10, 16, 9, 0).getTime();
    const weeksOn = new Date(2026, 10, 30, 9, 0).getTime();
    expect(freshness(at, nextMorning + 6 * 60 * MINUTE)).toBe('yesterday');
    expect(freshness(at, monday)).toBe('Thu');
    expect(freshness(at, weeksOn)).toBe('12 Nov');
  });

  it('says now for a time ahead of the clock', () => {
    expect(freshness(at + MINUTE, at)).toBe('just now');
  });
});
