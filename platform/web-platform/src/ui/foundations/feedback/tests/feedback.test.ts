import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOMENTS, feedback, onFeedback, onHaptic } from '../index.ts';

const NEXT_TOUCH_MS = 200;

const stops: Array<() => void> = [];

const listening = () => {
  const felt = vi.fn();
  stops.push(onHaptic(felt));
  return () => felt.mock.calls.flat();
};

let now = 0;

const nextTouch = () => {
  now += NEXT_TOUCH_MS;
};

beforeEach(() => {
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  nextTouch();
});

afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  vi.restoreAllMocks();
});

describe('feedback', () => {
  it('tells every moment to who listens, until they stop', () => {
    const heard = vi.fn();
    const stop = onFeedback(heard);
    for (const moment of MOMENTS) feedback(moment);
    stop();
    feedback('sent');
    expect(heard.mock.calls.flat()).toEqual([...MOMENTS]);
  });

  it('is one haptic for all that one touch does, and always says how it went', () => {
    const felt = listening();
    feedback('press');
    feedback('change');
    feedback('open');
    feedback('done');
    nextTouch();
    feedback('change');
    expect(felt()).toEqual(['firm', 'success', 'light']);
  });

  it('feels as the control asks, and a silent one keeps its whole touch silent', () => {
    const felt = listening();
    feedback('press', 'light');
    nextTouch();
    feedback('press', 'none');
    feedback('open');
    expect(felt()).toEqual(['light']);
  });
});
