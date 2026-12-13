import { describe, expect, it } from 'vitest';
import {
  clipOf,
  crossOf,
  fillOf,
  type Geometry,
  passes,
  shrunkOf,
  WIDTH,
  widthIn,
} from '../motion.ts';

const GEOMETRY: Geometry = {
  width: 1000,
  height: 800,
  button: { left: 928, top: 728, right: 984, bottom: 784 },
  side: { left: 580, top: 0, right: 1000, bottom: 800 },
  full: { left: 0, top: 0, right: 1000, bottom: 800 },
  radius: 16,
  head: 0,
};

const release = (offset: number, velocity: number, furthest = offset) => ({
  offset,
  velocity,
  projected: offset,
  furthest,
});

describe('the Launcher’s motion', () => {
  it('clips to the round button when closed and to the panel when open', () => {
    expect(clipOf(GEOMETRY, 0, 0)).toBe(
      'inset(728px 16px 16px 928px round 28px)',
    );
    expect(clipOf(GEOMETRY, 1, 0)).toBe('inset(0px 0px 0px 580px round 16px)');
    expect(clipOf(GEOMETRY, 1, 1)).toBe('inset(0px 0px 0px 0px round 16px)');
  });

  it('keeps the + at the centre of the button and of the close button', () => {
    expect(crossOf(GEOMETRY, 0, 0)).toEqual({ x: 956, y: 756 });
    expect(crossOf(GEOMETRY, 1, 0)).toEqual({ x: 972, y: 28 });
  });

  it('keeps the × by the header when the header sits below the screen’s top edge', () => {
    const below = { ...GEOMETRY, head: 62 };
    expect(crossOf(below, 0, 0)).toEqual({ x: 956, y: 756 });
    expect(crossOf(below, 1, 0)).toEqual({ x: 972, y: 90 });
  });

  it('lets the button’s color go by a third of the way', () => {
    expect(fillOf(0)).toBe(1);
    expect(fillOf(0.35)).toBe(0);
  });

  it('shrinks a dragged panel by at most 8%', () => {
    expect(shrunkOf(0, 400)).toBe(1);
    expect(shrunkOf(800, 400)).toBeCloseTo(0.92);
  });

  it('closes past 35% or on a flick, never when the finger came back', () => {
    expect(passes(150, release(150, 0), 400)).toBe(true);
    expect(passes(40, release(40, 600), 400)).toBe(true);
    expect(passes(40, release(40, 100), 400)).toBe(false);
    expect(passes(200, release(200, 0, 260), 400)).toBe(false);
    expect(passes(200, release(200, -200), 400)).toBe(false);
  });

  it('keeps the width between its least and most, leaving room for the page', () => {
    expect(widthIn(100, 1400)).toBe(WIDTH.least);
    expect(widthIn(2000, 1400)).toBe(WIDTH.most);
    expect(widthIn(900, 800)).toBe(680);
  });
});
