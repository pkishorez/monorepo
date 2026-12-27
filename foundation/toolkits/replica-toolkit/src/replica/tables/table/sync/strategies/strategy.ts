import { Effect, Stream } from 'effect';
import type { Duration } from 'effect';
import { waitToRetry } from './retry.js';

export type Version = string | number;

export interface RowCodec<Row> {
  readonly id: (row: Row) => string;
  readonly version: (row: Row) => Version;
  readonly deleted: (row: Row) => boolean;
  readonly encode: (row: Row) => unknown;
  readonly decode: (value: unknown) => Row;
}

export interface Pulled<Row> {
  readonly put: ReadonlyArray<Row>;
  readonly remove: ReadonlyArray<string>;
  readonly missing?: ReadonlyArray<string>;
  readonly state: unknown;
  readonly hasOlder: boolean;
}

export type RunPhase = 'catching-up' | 'polling' | 'live' | 'idle';

export interface Runner<Row> {
  readonly rows: RowCodec<Row>;
  readonly saved: unknown;
  readonly held: () => ReadonlyMap<string, Row>;
  readonly emit: (pulled: Pulled<Row>) => Effect.Effect<void, unknown>;
  readonly phase: (phase: RunPhase) => Effect.Effect<void>;
  readonly recovered: Effect.Effect<void>;
  readonly older: <E, R>(
    page: Effect.Effect<void, E, R>,
  ) => Effect.Effect<void, E, R>;
}

export interface Strategy<Row, R = never> {
  readonly kind: 'oldToNew' | 'newToOld' | 'snapshot' | 'fetch';
  readonly run: (runner: Runner<Row>) => Effect.Effect<void, unknown, R>;
}

export const compareVersions = (left: Version, right: Version): number => {
  if (typeof left === 'number' && typeof right === 'number')
    return left - right;
  const a = String(left);
  const b = String(right);
  return a < b ? -1 : a > b ? 1 : 0;
};

export const ordering =
  <Row>(rows: RowCodec<Row>) =>
  (left: Row, right: Row) =>
    compareVersions(rows.version(left), rows.version(right));

export const newestOf = <Row>(
  rows: RowCodec<Row>,
  batch: ReadonlyArray<Row>,
) => {
  const order = ordering(rows);
  return batch.reduce<Row | null>(
    (newest, row) =>
      newest === null || order(row, newest) >= 0 ? row : newest,
    null,
  );
};

export const oldestOf = <Row>(
  rows: RowCodec<Row>,
  batch: ReadonlyArray<Row>,
) => {
  const order = ordering(rows);
  return batch.reduce<Row | null>(
    (oldest, row) => (oldest === null || order(row, oldest) < 0 ? row : oldest),
    null,
  );
};

export const markOf = <Row>(rows: RowCodec<Row>, row: Row | null) =>
  row === null ? null : `${rows.id(row)}@${String(rows.version(row))}`;

export const savedOr = <A>(read: () => A, start: A): A => {
  try {
    return read();
  } catch {
    return start;
  }
};

export const split = <Row>(rows: RowCodec<Row>, batch: ReadonlyArray<Row>) => ({
  put: batch.filter((row) => !rows.deleted(row)),
  remove: batch.filter((row) => rows.deleted(row)).map((row) => rows.id(row)),
});

export const keepOpen = <Row, R>(
  runner: Runner<Row>,
  subscribe: () => Stream.Stream<ReadonlyArray<Row>, unknown, R>,
  take: (list: ReadonlyArray<Row>) => Effect.Effect<void, unknown>,
) =>
  Effect.forever(
    Effect.gen(function* () {
      let caughtUp = false;
      yield* runner.phase('catching-up');
      yield* Stream.runForEach(subscribe(), (list) =>
        Effect.gen(function* () {
          yield* take(list);
          if (caughtUp) return;
          caughtUp = true;
          yield* runner.recovered;
          yield* runner.phase('live');
        }),
      );
      if (!caughtUp)
        return yield* Effect.fail(
          new Error('the subscription ended before its first list'),
        );
      yield* waitToRetry(1);
    }),
  );

export const keepFresh = <R>(
  runner: Runner<unknown>,
  catchUp: Effect.Effect<void, unknown, R>,
  live: (() => Effect.Effect<void, unknown, R>) | null,
  pollEvery: Duration.Input | undefined,
): Effect.Effect<void, unknown, R> => {
  if (live !== null)
    return Effect.forever(
      catchUp.pipe(
        Effect.andThen(runner.phase('live')),
        Effect.andThen(Effect.suspend(live)),
        Effect.andThen(waitToRetry(1)),
      ),
    );
  if (pollEvery !== undefined)
    return Effect.forever(
      catchUp.pipe(
        Effect.andThen(runner.phase('polling')),
        Effect.andThen(Effect.sleep(pollEvery)),
      ),
    );
  return catchUp.pipe(Effect.andThen(runner.phase('idle')));
};
