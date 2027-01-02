import { describe, expect, it } from 'vitest';
import {
  END,
  holdAt,
  intend,
  roomUnder,
  scrolled,
  scrollFor,
  touched,
} from '../transcript/hold.ts';
import type { Geometry, Held, Hold } from '../transcript/hold.ts';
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

  it.each(intentions)('after %s, a touch that scrolls ends it', (_, hold) => {
    const held = touched(intend(hold, 0), UP, false);
    expect(held.hold).toBe(hold);
    expect(scrolled(held, UP, 1, false)).toMatchObject({
      held: { hold: UP },
      isPutBack: false,
    });
  });

  it.each(intentions)(
    'a touch stops the glide of %s where it is',
    (_, hold) => {
      expect(touched(intend(hold, 0), UP, true).hold).toBe(UP);
    },
  );

  it('goes on past the finger, and to the end again once it is scrolled there', () => {
    let held: Held = touched(intend(END, 0), END, false);
    for (const here of [UP, { ...UP, key: 'm4' }, END]) {
      held = scrolled(held, here, 1000, false).held;
      expect(held.hold).toBe(here);
    }
  });

  it('leaves a scroll nobody’s finger made alone once all is calm, and keeps its hold', () => {
    const held = intend(END, 0);
    expect(scrolled(held, UP, 5000, false)).toEqual({ held, isPutBack: false });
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
      const hold = holdAt(before, top);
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
