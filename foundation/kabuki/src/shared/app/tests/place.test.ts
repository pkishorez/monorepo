import { expect, expectTypeOf, it } from 'vitest';
import { placed, placesOf } from '../index.ts';
import type { Box, Place } from '../index.ts';

const at = (...boxes: ReadonlyArray<Box>): Place => ({
  boxes: () => boxes,
  reveal: () => {},
});

const CELL: Box = { x: 2, y: 1, width: 20, height: 3 };

it('knows every place an Instance is drawn at, until each is gone', () => {
  const instance = {};
  const list = at(CELL);
  const dock = at();
  expect(placesOf(instance)).toEqual([]);
  const listGone = placed(instance, list);
  const dockGone = placed(instance, dock);
  expect(placesOf(instance)).toEqual([list, dock]);
  listGone();
  expect(placesOf(instance)).toEqual([dock]);
  dockGone();
  expect(placesOf(instance)).toEqual([]);
});

it('is plain numbers, so a terminal can say it as a page does', () => {
  expectTypeOf<Place>().toEqualTypeOf<{
    readonly boxes: () => ReadonlyArray<{
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
    }>;
    readonly reveal: () => void;
  }>();
  expectTypeOf(placed).parameters.toEqualTypeOf<[object, Place]>();
});
