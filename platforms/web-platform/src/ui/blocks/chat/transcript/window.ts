/*
 * Which items of a transcript are drawn, as numbers alone: where each
 * item starts, from the heights measured so far and a guess for the rest,
 * and the run of items that meets a band of the scroller. Nothing here
 * reads the page, so it is tested on its own.
 */

/** A run of items, by index: `from` to `to`, both drawn. */
export type Span = { readonly from: number; readonly to: number };

/** A band of the list, in px from its top. */
export type Band = { readonly top: number; readonly bottom: number };

/**
 * What an item not yet measured is taken to be: the mean of those that
 * were, so a page of older items arrives about as tall as it will be, or
 * `fallback` before any is.
 */
export const guessOf = (
  heights: ReadonlyMap<string, number>,
  fallback: number,
): number => {
  if (heights.size === 0) return fallback;
  let sum = 0;
  for (const height of heights.values()) sum += height;
  return sum / heights.size;
};

/**
 * Where each item starts, in px from the list's top, and one more entry
 * where the last ends: `tops[i + 1] - tops[i]` is item `i`'s height.
 */
export const topsOf = (
  keys: ReadonlyArray<string>,
  heights: ReadonlyMap<string, number>,
  guess: number,
): Float64Array => {
  const tops = new Float64Array(keys.length + 1);
  for (let i = 0; i < keys.length; i++)
    tops[i + 1] = tops[i]! + (heights.get(keys[i]!) ?? guess);
  return tops;
};

/** The first index whose end is below `y`, by halves. */
const firstEndingBelow = (tops: Float64Array, y: number): number => {
  let low = 0;
  let high = tops.length - 1;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (tops[middle + 1]! > y) high = middle;
    else low = middle + 1;
  }
  return low;
};

/** The items that meet `band`, at least one; none of an empty list. */
export const spanOf = (tops: Float64Array, band: Band): Span | null => {
  const count = tops.length - 1;
  if (count === 0) return null;
  const from = Math.min(firstEndingBelow(tops, band.top), count - 1);
  let to = Math.min(firstEndingBelow(tops, band.bottom), count - 1);
  // An item that starts exactly at the band's bottom does not meet it.
  if (to > from && tops[to]! >= band.bottom) to--;
  return { from, to };
};

/**
 * The span to draw for a view: `drawn` while it still holds the view and
 * half of `ahead` on either side, and takes no more than twice `ahead`;
 * otherwise the items that meet the view and all of `ahead` on either side.
 * So a scroll redraws the list only every so often, never on every pixel.
 */
export const nextSpan = (
  tops: Float64Array,
  drawn: Span | null,
  view: Band,
  ahead: number,
): Span | null => {
  const want = spanOf(tops, {
    top: view.top - ahead,
    bottom: view.bottom + ahead,
  });
  if (want === null || drawn === null) return want;
  const count = tops.length - 1;
  if (drawn.from < 0 || drawn.to >= count || drawn.from > drawn.to) return want;
  const need = spanOf(tops, {
    top: view.top - ahead / 2,
    bottom: view.bottom + ahead / 2,
  })!;
  const most = spanOf(tops, {
    top: view.top - ahead * 2,
    bottom: view.bottom + ahead * 2,
  })!;
  const holds = drawn.from <= need.from && drawn.to >= need.to;
  const lean = drawn.from >= most.from && drawn.to <= most.to;
  return holds && lean ? drawn : want;
};
