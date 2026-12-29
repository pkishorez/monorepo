import { motionValue } from 'motion/react';
import { describe, expect, it, vi } from 'vitest';
import { nearly, passes, place, travel, type Geometry } from '../rules.ts';

const release = (offset: number, velocity: number, furthest = offset) => ({
  offset,
  velocity,
  projected: Math.max(0, offset + velocity * 0.15),
  furthest,
});

const GEOMETRY: Geometry = {
  full: { left: 0, top: 40, width: 400, height: 225, radius: 0 },
  mini: { left: 16, top: 700, width: 80, height: 45, radius: 6 },
};

describe('passes', () => {
  it('goes far, or on a flick or momentum, but not when the finger turned back', () => {
    const releases = {
      'past 35% of the way, slowly': release(240, 0),
      'short of 35%, slowly': release(200, 0),
      'a flick, however short': release(30, 600),
      'short, at rest': release(180, 0),
      'short, carried past by momentum': release(180, 400),
      'far, moving back': release(500, -200),
      'come back from the furthest it went': release(400, 0, 430),
      'barely come back': release(400, 0, 408),
    };
    const goes = Object.entries(releases).map(([name, one]) => [
      name,
      passes(one.offset, one, 660),
    ]);
    expect(Object.fromEntries(goes)).toEqual({
      'past 35% of the way, slowly': true,
      'short of 35%, slowly': false,
      'a flick, however short': true,
      'short, at rest': false,
      'short, carried past by momentum': true,
      'far, moving back': false,
      'come back from the furthest it went': false,
      'barely come back': true,
    });
  });
});

describe('place', () => {
  it('leaves the video where it is when full', () => {
    expect(place(GEOMETRY, 0, 0)).toEqual({ x: 0, y: 0, scale: 1, radius: 0 });
  });

  it('puts it on the mini player when minimized, its corners as round', () => {
    const at = place(GEOMETRY, 1, 0);
    expect(at.x).toBe(16);
    expect(at.y).toBe(660);
    expect(at.scale).toBeCloseTo(0.2);
    expect(at.radius * at.scale).toBeCloseTo(6);
  });

  it('adds the lift on top, as the page rises or the mini player sinks', () => {
    expect(place(GEOMETRY, 0, -12).y).toBe(-12);
    expect(place(GEOMETRY, 1, 30).y).toBe(690);
  });

  it('moves 1:1 with the finger: the way down is the travel', () => {
    expect(travel(GEOMETRY)).toBe(660);
    expect(place(GEOMETRY, 100 / 660, 0).y).toBeCloseTo(100);
  });

  it('never scales by nothing before it is measured', () => {
    const none = {
      full: { left: 0, top: 0, width: 0, height: 0, radius: 0 },
      mini: { left: 0, top: 0, width: 0, height: 0, radius: 0 },
    };
    expect(place(none, 1, 0).scale).toBe(1);
    expect(travel(none)).toBe(1);
  });
});

describe('nearly', () => {
  it('calls once at 98% of the way, not at rest', () => {
    const value = motionValue(0);
    const then = vi.fn();
    nearly(value, 100, then);
    value.set(97);
    expect(then).not.toHaveBeenCalled();
    value.set(98.5);
    value.set(100);
    expect(then).toHaveBeenCalledTimes(1);
  });

  it('calls at once when it is already there', () => {
    const then = vi.fn();
    nearly(motionValue(5), 5, then);
    expect(then).toHaveBeenCalledTimes(1);
  });
});
