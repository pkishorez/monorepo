import { motionValue } from 'motion/react';
import { describe, expect, it, vi } from 'vitest';
import { nearly, place, travel, type Geometry } from '../rules.ts';

const GEOMETRY: Geometry = {
  full: { left: 0, top: 40, width: 400, height: 225, radius: 0 },
  mini: { left: 16, top: 700, width: 80, height: 45, radius: 6 },
};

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
