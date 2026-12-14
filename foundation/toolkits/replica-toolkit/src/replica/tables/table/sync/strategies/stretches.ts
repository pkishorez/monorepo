import { newestOf, oldestOf, ordering } from './strategy.js';
import type { RowCodec } from './strategy.js';

export interface Stretch<Row> {
  readonly low: Row;
  readonly high: Row;
}

export interface Stretches<Row> {
  readonly list: ReadonlyArray<Stretch<Row>>;
  readonly reachedOldest: boolean;
}

interface Saved {
  readonly stretches?: ReadonlyArray<{
    readonly low: unknown;
    readonly high: unknown;
  }>;
  readonly reachedOldest?: boolean;
}

export const decode = <Row>(
  rows: RowCodec<Row>,
  saved: unknown,
): Stretches<Row> => {
  const given = saved as Saved | undefined;
  return {
    list: (given?.stretches ?? []).map(({ low, high }) => ({
      low: rows.decode(low),
      high: rows.decode(high),
    })),
    reachedOldest: given?.reachedOldest ?? false,
  };
};

export const encode = <Row>(rows: RowCodec<Row>, state: Stretches<Row>) => ({
  stretches: state.list.map(({ low, high }) => ({
    low: rows.encode(low),
    high: rows.encode(high),
  })),
  reachedOldest: state.reachedOldest,
});

export const hasOlder = <Row>(state: Stretches<Row>) =>
  state.list.length > 1 || !state.reachedOldest;

export const canStep = <Row>(state: Stretches<Row>) =>
  state.list.length > 1 || (state.list.length === 1 && !state.reachedOldest);

export const settledOf = <Row>(
  rows: RowCodec<Row>,
  batch: ReadonlyArray<Row>,
  windowMillis: number,
): Row | null => {
  const newest = newestOf(rows, batch);
  if (newest === null || windowMillis <= 0) return newest;
  const top = rows.version(newest);
  if (typeof top !== 'number') return newest;
  return newestOf(
    rows,
    batch.filter((row) => {
      const version = rows.version(row);
      return typeof version === 'number' && version <= top - windowMillis;
    }),
  );
};

const cover = <Row>(
  rows: RowCodec<Row>,
  list: ReadonlyArray<Stretch<Row>>,
  added: Stretch<Row>,
): ReadonlyArray<Stretch<Row>> => {
  const order = ordering(rows);
  const sorted = [...list, added].sort((a, b) => order(a.low, b.low));
  const merged: Array<Stretch<Row>> = [];
  for (const stretch of sorted) {
    const previous = merged.at(-1);
    if (previous === undefined || order(stretch.low, previous.high) > 0)
      merged.push(stretch);
    else if (order(stretch.high, previous.high) > 0)
      merged[merged.length - 1] = { low: previous.low, high: stretch.high };
  }
  return merged;
};

export const afterNewest = <Row>(
  rows: RowCodec<Row>,
  state: Stretches<Row>,
  page: ReadonlyArray<Row>,
  settled: Row | null,
): Stretches<Row> => {
  const low = oldestOf(rows, page);
  if (low !== null)
    return {
      ...state,
      list: cover(rows, state.list, { low, high: settled ?? low }),
    };
  return state.list.length === 0 ? { ...state, reachedOldest: true } : state;
};

export const afterNewer = <Row>(
  rows: RowCodec<Row>,
  state: Stretches<Row>,
  page: ReadonlyArray<Row>,
  settled: Row | null,
): Stretches<Row> => {
  if (settled === null) return state;
  const top = state.list.at(-1);
  if (top === undefined)
    return {
      ...state,
      list: cover(rows, state.list, {
        low: oldestOf(rows, page) ?? settled,
        high: settled,
      }),
    };
  if (ordering(rows)(settled, top.high) <= 0) return state;
  return {
    ...state,
    list: [...state.list.slice(0, -1), { low: top.low, high: settled }],
  };
};

export const afterOlder = <Row>(
  rows: RowCodec<Row>,
  state: Stretches<Row>,
  page: ReadonlyArray<Row>,
): Stretches<Row> => {
  const order = ordering(rows);
  const upper = state.list.at(-1);
  if (upper === undefined) return state;
  const lower = state.list.at(-2);
  const floor = oldestOf(rows, page);
  const below = state.list.slice(0, -2);
  if (floor === null || order(floor, upper.low) >= 0)
    return lower === undefined
      ? { ...state, reachedOldest: true }
      : { ...state, list: [...below, { low: lower.low, high: upper.high }] };
  if (lower !== undefined && order(floor, lower.high) <= 0)
    return {
      ...state,
      list: [
        ...below,
        {
          low: order(floor, lower.low) < 0 ? floor : lower.low,
          high: upper.high,
        },
      ],
    };
  return {
    ...state,
    list: [...state.list.slice(0, -1), { low: floor, high: upper.high }],
  };
};
