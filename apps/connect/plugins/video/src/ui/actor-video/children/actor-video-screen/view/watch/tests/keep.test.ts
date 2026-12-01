import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  keptTimeOf,
  resumeAt,
  speedOf,
} from '../../../logic/shared/selectors/index.ts';
import { throttled } from '../keep.ts';

describe('resumeAt', () => {
  it('resumes where it was', () => {
    expect(resumeAt(83, 600)).toBe(83);
  });

  it('starts at the top near either end, or with nothing kept', () => {
    expect(resumeAt(undefined, 600)).toBeNull();
    expect(resumeAt(2, 600)).toBeNull();
    expect(resumeAt(595, 600)).toBeNull();
    expect(resumeAt(83, Number.NaN)).toBeNull();
  });
});

describe('keptTimeOf', () => {
  it('keeps where it is, and 0 near either end so it starts over', () => {
    expect(keptTimeOf(83, 600)).toBe(83);
    expect(keptTimeOf(3, 600)).toBe(0);
    expect(keptTimeOf(595, 600)).toBe(0);
  });
});

describe('speedOf', () => {
  it('takes a speed the player plays at, and no other', () => {
    expect(speedOf(1.5)).toBe(1.5);
    expect(speedOf(0)).toBeNull();
    expect(speedOf(16)).toBeNull();
    expect(speedOf(undefined)).toBeNull();
  });
});

describe('throttled', () => {
  afterEach(() => vi.useRealTimers());

  it('runs at once, then at most once a period, with the latest arguments', () => {
    vi.useFakeTimers();
    const run = vi.fn();
    const saved = throttled(run, 2000, () => Date.now());
    saved.call(1);
    saved.call(2);
    saved.call(3);
    expect(run.mock.calls).toEqual([[1]]);
    vi.advanceTimersByTime(2000);
    expect(run.mock.calls).toEqual([[1], [3]]);
  });

  it('runs a held call now on flush, and drops it on cancel', () => {
    vi.useFakeTimers();
    const run = vi.fn();
    const saved = throttled(run, 2000, () => Date.now());
    saved.call(1);
    saved.call(2);
    saved.flush();
    expect(run.mock.calls).toEqual([[1], [2]]);
    saved.call(3);
    saved.cancel();
    vi.advanceTimersByTime(5000);
    expect(run.mock.calls).toEqual([[1], [2]]);
  });
});
