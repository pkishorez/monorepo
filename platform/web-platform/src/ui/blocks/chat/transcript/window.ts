export type Span = { readonly from: number; readonly to: number };

export type Band = { readonly top: number; readonly bottom: number };

export const guessOf = (
  heights: ReadonlyMap<string, number>,
  fallback: number,
): number => {
  if (heights.size === 0) return fallback;
  let sum = 0;
  for (const height of heights.values()) sum += height;
  return sum / heights.size;
};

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

export const indexAt = (tops: Float64Array, y: number): number =>
  Math.min(firstEndingBelow(tops, y), tops.length - 2);

export const spanOf = (tops: Float64Array, band: Band): Span | null => {
  const count = tops.length - 1;
  if (count === 0) return null;
  const from = indexAt(tops, band.top);
  let to = indexAt(tops, band.bottom);
  const lastStartsAtBottom = tops[to]! >= band.bottom;
  if (to > from && lastStartsAtBottom) to--;
  return { from, to };
};

const withOneAbove = (span: Span): Span => ({
  from: Math.max(0, span.from - 1),
  to: span.to,
});

export const nextSpan = (
  tops: Float64Array,
  drawn: Span | null,
  view: Band,
  ahead: number,
): Span | null => {
  const within = (distance: number) => {
    const span = spanOf(tops, {
      top: view.top - distance,
      bottom: view.bottom + distance,
    });
    return span === null ? null : withOneAbove(span);
  };
  const want = within(ahead);
  const need = within(ahead / 2);
  const most = within(ahead * 2);
  if (want === null || need === null || most === null || drawn === null)
    return want;
  const count = tops.length - 1;
  if (drawn.from < 0 || drawn.to >= count || drawn.from > drawn.to) return want;
  const holds = drawn.from <= need.from && drawn.to >= need.to;
  const lean = drawn.from >= most.from && drawn.to <= most.to;
  return holds && lean ? drawn : want;
};

export const isSameSpan = (one: Span | null, other: Span | null): boolean =>
  one === other ||
  (one !== null &&
    other !== null &&
    one.from === other.from &&
    one.to === other.to);
