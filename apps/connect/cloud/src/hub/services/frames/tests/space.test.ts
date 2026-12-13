import { describe, expect, it } from 'vitest';
import { insetsOf, roomOf } from '../real/space.ts';

const PHONE = { top: 62, right: 0, bottom: 34, left: 0 };

describe('the room an app frame keeps clear of the screen’s edges', () => {
  it('is none at the bottom of a frame that ends above the tab bar, nor at a top the Hub already cleared', () => {
    expect(
      insetsOf(
        PHONE,
        { top: 62, right: 393, bottom: 740, left: 0 },
        { width: 393, height: 852 },
      ),
    ).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  });

  it('is the home indicator’s room for a frame that reaches the foot of the screen', () => {
    expect(
      insetsOf(
        { top: 0, right: 59, bottom: 21, left: 59 },
        { top: 0, right: 852, bottom: 393, left: 88 },
        { width: 852, height: 393 },
      ),
    ).toEqual({ top: 0, right: 59, bottom: 21, left: 0 });
  });

  it('is not told of a frame with no size, which would claim the notch’s room twice', () => {
    expect(
      insetsOf(
        PHONE,
        { top: 0, right: 0, bottom: 0, left: 0 },
        { width: 393, height: 852 },
      ),
    ).toBeNull();
  });
});

describe('the room an app frame leaves for what the Hub draws over it', () => {
  const FRAME = { top: 62, right: 393, bottom: 852, left: 0 };
  const EDGES = { top: 0, right: 0, bottom: 34, left: 0 };

  it('is the tab bar’s height at the foot of a frame the bar floats over', () => {
    expect(
      roomOf(EDGES, FRAME, [{ top: 746, right: 393, bottom: 852, left: 0 }]),
    ).toEqual({ top: 0, right: 0, bottom: 106, left: 0 });
  });

  it('is only the screen’s edge where nothing floats over the frame', () => {
    expect(roomOf(EDGES, FRAME, [])).toEqual(EDGES);
    expect(
      roomOf(EDGES, FRAME, [{ top: 0, right: 88, bottom: 852, left: 0 }]),
    ).toEqual(EDGES);
  });
});
