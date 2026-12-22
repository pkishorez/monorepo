import { describe, expect, it } from 'vitest';
import { layout } from '../layout.ts';

const lay = (
  room: number,
  count: number,
  {
    align = 'center' as 'center' | 'start',
    front = count - 1,
    cursor = null as number | null,
  } = {},
) => layout({ room, count, front, cursor, align });

describe('layout', () => {
  it.each([
    [600, 360],
    [1000, 550],
    [2400, 760],
  ])(
    'in %i makes every screen %i wide, however many are open',
    (room, width) => {
      for (const count of [1, 2, 5, 15])
        expect(lay(room, count).width).toBe(width);
    },
  );

  it('keeps all of them around the centre, wider with each one more', () => {
    const froms = [1, 2, 3].map((count) => {
      const { places, width } = lay(2400, count);
      const from = places[0]!.left;
      expect(
        Math.abs(from - (2400 - places.at(-1)!.left - width)),
      ).toBeLessThan(3);
      return from;
    });
    expect(froms[0]).toBeGreaterThan(froms[1]!);
    expect(froms[1]).toBeGreaterThan(froms[2]!);
  });

  it('lays them from the left with `start`', () => {
    for (const count of [1, 2, 3])
      expect(lay(2400, count, { align: 'start' }).places[0]!.left).toBe(0);
  });

  it('makes the newest the largest, and those before it a step smaller', () => {
    expect(lay(1600, 6).places.map(({ scale }) => scale)).toEqual([
      0.85, 0.85, 0.85, 0.9, 0.95, 1,
    ]);
  });

  it('slides the later ones aside until the one in front is whole', () => {
    for (const room of [1000, 1600, 2400])
      for (const count of [2, 3, 4])
        for (let front = 0; front < count - 1; front++) {
          const rest = lay(room, count).places;
          const { places, width } = lay(room, count, { front });
          const { left, scale } = places[front]!;
          expect(left).toBe(rest[front]!.left);
          expect(places[front + 1]!.left).toBeGreaterThanOrEqual(
            Math.floor(left + width * scale),
          );
          expect(places.map((place) => place.scale)).toEqual(
            rest.map((place) => place.scale),
          );
        }
  });

  it('keeps part of every one in sight, whichever is in front', () => {
    for (const room of [600, 1000, 1600, 2400])
      for (const count of [2, 3, 6, 15])
        for (let front = 0; front < count; front++)
          for (const { seen } of lay(room, count, { front }).places)
            expect(seen).toBeGreaterThan(9);
  });

  it('keeps an earlier one under the cursor that rests on it', () => {
    for (const room of [600, 1000, 1600, 2400])
      for (const count of [3, 6, 15])
        for (let from = 0; from < count; from++) {
          const { places } = lay(room, count, { front: from });
          places.slice(0, -1).forEach(({ left, seen }, front) => {
            for (const part of [0.1, 0.5, 0.9]) {
              const cursor = left + seen * part;
              const now = lay(room, count, { front, cursor }).places[front]!;
              expect(now.left).toBeLessThanOrEqual(cursor + 1);
              expect(now.left + now.seen).toBeGreaterThanOrEqual(cursor - 1);
            }
          });
        }
  });
});
