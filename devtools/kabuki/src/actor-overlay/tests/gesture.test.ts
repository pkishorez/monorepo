import { describe, expect, it } from 'vitest';
import {
  FLICK,
  OPENS_PAST,
  flickSpeed,
  isFromBottom,
  isOpening,
} from '../shared/index.ts';

const HEIGHT = 800;

describe('a three-finger swipe up', () => {
  it('starts only from the lowest quarter of the screen', () => {
    expect(isFromBottom(599, HEIGHT)).toBe(false);
    expect(isFromBottom(600, HEIGHT)).toBe(true);
    expect(isFromBottom(HEIGHT, HEIGHT)).toBe(true);
  });

  it('opens once it travels past a quarter of the screen', () => {
    expect(OPENS_PAST).toBe(0.25);
    expect(isOpening({ travel: 199, velocity: 0, height: HEIGHT })).toBe(false);
    expect(isOpening({ travel: 200, velocity: 0, height: HEIGHT })).toBe(true);
  });

  it('opens on a fast flick, however short', () => {
    expect(isOpening({ travel: 40, velocity: FLICK, height: HEIGHT })).toBe(
      true,
    );
    expect(isOpening({ travel: 40, velocity: FLICK - 1, height: HEIGHT })).toBe(
      false,
    );
  });

  it('never opens when it went down', () => {
    expect(isOpening({ travel: 0, velocity: FLICK * 2, height: HEIGHT })).toBe(
      false,
    );
  });
});

describe('how fast it moved', () => {
  it('is the speed over the last tenth of a second, in pixels a second', () => {
    expect(
      flickSpeed([
        { at: 0, travel: 0 },
        { at: 400, travel: 10 },
        { at: 450, travel: 30 },
        { at: 500, travel: 60 },
      ]),
    ).toBe(500);
  });

  it('is nothing with one sample or none', () => {
    expect(flickSpeed([])).toBe(0);
    expect(flickSpeed([{ at: 10, travel: 50 }])).toBe(0);
  });
});
