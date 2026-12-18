import { describe, expect, it } from 'vitest';
import { restOf, stopsOf } from '../stops.ts';

const PHONE = stopsOf(false, { width: 390, height: 800 }, 840);

describe('where a Tray rests', () => {
  it('shows a little over half the screen at half, and slides a column out sideways', () => {
    expect(PHONE).toEqual({ full: 0, half: 338, min: 824 });
    expect(stopsOf(true, { width: 400, height: 900 }, 900)).toEqual({
      full: 0,
      half: 0,
      min: 424,
    });
  });

  it('goes to the nearest size when let go slowly', () => {
    expect(restOf(100, 0, PHONE)).toBe('full');
    expect(restOf(300, 0, PHONE)).toBe('half');
    expect(restOf(700, 0, PHONE)).toBe('min');
  });

  it('goes one size on at a flick, however short', () => {
    expect(restOf(10, 900, PHONE)).toBe('half');
    expect(restOf(380, 900, PHONE)).toBe('min');
    expect(restOf(330, -900, PHONE)).toBe('full');
    expect(restOf(700, -900, PHONE)).toBe('half');
  });
});
