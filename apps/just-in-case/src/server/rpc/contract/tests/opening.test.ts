import { describe, expect, it } from 'vitest';
import { isOpen, latestOpening, yearsFrom } from '../index.ts';

describe('when a letter opens', () => {
  const opensAt = Date.UTC(2031, 2, 3, 9, 0);

  it('keeps it sealed until its date', () => {
    expect(isOpen(opensAt, opensAt - 1)).toBe(false);
  });

  it('opens it from that moment on', () => {
    expect(isOpen(opensAt, opensAt)).toBe(true);
  });

  it('counts years by the calendar', () => {
    expect(new Date(yearsFrom(opensAt, 5)).getUTCFullYear()).toBe(2036);
  });

  it('lets a letter wait at most fifty years', () => {
    expect(new Date(latestOpening(opensAt)).getUTCFullYear()).toBe(2081);
  });
});
