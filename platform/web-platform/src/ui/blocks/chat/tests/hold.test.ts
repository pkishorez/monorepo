import { describe, expect, it } from 'vitest';
import {
  END,
  holdAt,
  intend,
  roomUnder,
  scrolled,
  scrollFor,
} from '../transcript/hold.ts';
import type { Geometry, Hold } from '../transcript/hold.ts';
import { topsOf } from '../transcript/window.ts';

const keys = Array.from({ length: 50 }, (_, i) => `m${i}`);
const indexOf = new Map(keys.map((key, index) => [key, index]));

const geometryOf = (
  heights: ReadonlyMap<string, number> = new Map(),
): Geometry => {
  const tops = topsOf(keys, heights, 100);
  return {
    keys,
    tops,
    isMeasured: () => true,
    start: 0,
    most: tops[50]! - 500,
    view: 500,
  };
};

const UP: Hold = { at: 'message', key: 'm10', offset: -20 };
const SENT: Hold = { at: 'message', key: 'm49', offset: 'middle' };

describe('what holds the view', () => {
  const intentions = [
    ['the button', END],
    ['sending', SENT],
  ] as const;

  it.each(intentions)(
    'after %s, no scroll alone ends it, however long momentum goes on',
    (_, hold) => {
      for (const isGliding of [true, false])
        for (const every of [1, 16, 200]) {
          let held = intend(hold, 0);
          for (let now = every; now < 4000; now += every) {
            const next = scrolled(held, UP, now, isGliding);
            expect(next.isPutBack, `at ${now}ms, every ${every}ms`).toBe(true);
            held = next.held;
            expect(held.hold).toBe(hold);
          }
        }
    },
  );

  it.each(intentions)(
    'once %s is done, any scroll that is not its own takes the hold',
    (_, hold) => {
      const next = scrolled(intend(hold, 0), UP, 5000, false);
      expect(next).toMatchObject({ held: { hold: UP }, isPutBack: false });
    },
  );

  it('lets go of the end with any move up, and takes it again only with one down to it', () => {
    const geometry = geometryOf();
    for (const [below, isUp, at] of [
      [0, true, 'end'],
      [-30, true, 'end'],
      [1, true, 'message'],
      [8, true, 'message'],
      [8, false, 'end'],
      [9, false, 'message'],
    ] as const)
      expect(
        holdAt(geometry, geometry.most - below, isUp).at,
        `${below}px below, ${isUp ? 'up' : 'down'}`,
      ).toBe(at);
  });
});

describe('where a hold is', () => {
  it('is the same place again for every scroll, whatever the heights above become', () => {
    const before = geometryOf();
    const taller = geometryOf(
      new Map([
        ['m2', 700],
        ['m5', 10],
      ]),
    );
    for (let top = 0; top <= before.most; top += 37) {
      const hold = holdAt(before, top, false);
      expect(scrollFor(hold, before, indexOf), `at ${top}`).toBeCloseTo(
        hold.at === 'end' ? before.most : top,
      );
      if (hold.at !== 'message' || typeof hold.offset !== 'number') continue;
      const index = indexOf.get(hold.key)!;
      const shown = taller.tops[index]! - scrollFor(hold, taller, indexOf);
      const isPastAnEnd = top < 100 && index < 6;
      if (!isPastAnEnd) expect(shown, `at ${top}`).toBeCloseTo(hold.offset);
    }
  });

  it('puts a sent message in the middle, or near the top when it is taller than the view', () => {
    const offsetOf = (height: number) => {
      const geometry = geometryOf(new Map([['m49', height]]));
      const room = roomUnder(geometry, 24, 49);
      const most = geometry.tops[50]! + 24 + room - 500;
      return (
        geometry.tops[49]! - scrollFor(SENT, { ...geometry, most }, indexOf)
      );
    };
    expect([60, 300, 460].map(offsetOf)).toEqual([220, 100, 20]);
    expect(offsetOf(900)).toBe(16);
  });

  it('has no room left once the reply reaches the bottom', () => {
    const room = (reply: number) =>
      roomUnder(
        geometryOf(
          new Map([
            ['m48', 60],
            ['m49', reply],
          ]),
        ),
        24,
        48,
      );
    expect([0, 100, 196, 900].map(room)).toEqual([196, 96, 0, 0]);
  });
});
