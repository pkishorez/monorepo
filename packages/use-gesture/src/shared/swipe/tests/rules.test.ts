import { describe, expect, it } from 'vitest';
import {
  commits,
  createVelocity,
  fingersMatch,
  release,
  reversed,
  tension,
} from '../rules.ts';

describe('createVelocity', () => {
  it('measures px/s over the last 100ms', () => {
    const velocity = createVelocity();
    velocity.add(0, 0);
    velocity.add(50, 50);
    expect(velocity.at(50, 50)).toBe(1000);
  });

  it('falls to 0 while the fingers rest', () => {
    const velocity = createVelocity();
    velocity.add(0, 0);
    velocity.add(50, 50);
    expect(velocity.at(100, 50)).toBe(500);
    expect(velocity.at(151, 50)).toBe(0);
  });

  it('is 0 once the fingers rested 90ms, though the window still holds a move', () => {
    const velocity = createVelocity();
    velocity.add(0, 0);
    velocity.add(5, 10);
    velocity.add(10, 20);
    expect(velocity.at(100, 20)).toBe(0);
    expect(velocity.at(60, 20)).toBeCloseTo(333.3, 0);
  });
});

describe('commits', () => {
  it('needs either the distance or the velocity', () => {
    const rule = { distance: 80, velocity: 500 };
    expect(commits(rule, 80, 0)).toBe(true);
    expect(commits(rule, 10, 600)).toBe(true);
    expect(commits(rule, 10, 100)).toBe(false);
    expect(commits({ velocity: 500 }, 1000, 0)).toBe(false);
  });
});

it('matches finger counts exactly or in a range', () => {
  expect(fingersMatch(2, 2)).toBe(true);
  expect(fingersMatch(2, 1)).toBe(false);
  expect(fingersMatch([1, 3], 3)).toBe(true);
});

it('projects momentum, never below 0', () => {
  expect(release(100, 1000).projected).toBe(250);
  expect(release(10, -1000).projected).toBe(0);
});

it('keeps the furthest point, and never one short of where it is', () => {
  expect(release(80, 0, 120).furthest).toBe(120);
  expect(release(80, 0, 50).furthest).toBe(80);
});

it('reads a return of more than `reversal` px as a change of mind', () => {
  expect(reversed(10, 100, 111)).toBe(true);
  expect(reversed(10, 100, 110)).toBe(false);
  expect(reversed(undefined, 0, 500)).toBe(false);
});

it('gives less with every px of tension, never reaching its limit', () => {
  expect(tension(0, 16)).toBe(0);
  expect(tension(16, 16)).toBeCloseTo(6.4);
  expect(tension(10_000, 16)).toBeLessThan(16);
  expect(tension(-10_000, 16)).toBeGreaterThan(-16);
  expect(tension(50, 0)).toBe(0);
});
