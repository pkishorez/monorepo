import { useMemo, type RefObject } from 'react';
import {
  defaultRangeExtractor,
  useVirtualizer,
  type Range,
} from '@tanstack/react-virtual';

const overscan = 12;

export function rowsToDraw(
  range: Range,
  keep: ReadonlyArray<number>,
): Array<number> {
  const drawn = new Set(defaultRangeExtractor(range));
  for (const index of keep)
    if (index >= 0 && index < range.count) drawn.add(index);
  return [...drawn].sort((a, b) => a - b);
}

export function placesAmongSiblings(
  depths: ReadonlyArray<number>,
): ReadonlyArray<{ readonly position: number; readonly of: number }> {
  interface Group {
    readonly depth: number;
    size: number;
  }
  const places: Array<{ group: Group; position: number }> = [];
  const open: Array<Group> = [];
  for (const depth of depths) {
    while (open.length > 0 && open.at(-1)!.depth > depth) open.pop();
    let group = open.at(-1);
    if (group?.depth !== depth) {
      group = { depth, size: 0 };
      open.push(group);
    }
    group.size += 1;
    places.push({ group, position: group.size });
  }
  return places.map(({ group, position }) => ({ position, of: group.size }));
}

export function useVirtualRows({
  count,
  scroller,
  size,
  keyOf,
  keep,
}: {
  readonly count: number;
  readonly scroller: RefObject<HTMLElement | null>;
  readonly size: number;
  readonly keyOf: (index: number) => string;
  readonly keep: ReadonlyArray<number | undefined>;
}): ReadonlyArray<number> {
  const kept = keep.filter((index) => index !== undefined).join();
  const rangeExtractor = useMemo(() => {
    const always = kept === '' ? [] : kept.split(',').map(Number);
    return (range: Range) => rowsToDraw(range, always);
  }, [kept]);
  return useVirtualizer({
    count,
    getScrollElement: () => scroller.current,
    estimateSize: () => size,
    getItemKey: keyOf,
    overscan,
    rangeExtractor,
    initialRect: { width: 0, height: globalThis.innerHeight ?? 0 },
  }).getVirtualIndexes();
}
