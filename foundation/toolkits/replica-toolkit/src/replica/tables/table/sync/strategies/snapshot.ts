import { Effect, Stream } from 'effect';
import type { Duration } from 'effect';
import { waitToRetry } from './retry.js';
import { keepFresh } from './strategy.js';
import type { RowCodec, Runner, Strategy } from './strategy.js';

type Fetch<Row, R> = () => Effect.Effect<ReadonlyArray<Row>, unknown, R>;

type Subscribe<Row, R> = () => Stream.Stream<ReadonlyArray<Row>, unknown, R>;

/** What `Sync.snapshot` reads the whole list with: `fetch`, `subscribe`, or both. */
export type SnapshotOptions<Row, R> =
  | {
      readonly fetch: Fetch<Row, R>;
      readonly subscribe?: Subscribe<Row, R>;
      readonly pollEvery?: Duration.Input;
    }
  | {
      readonly fetch?: undefined;
      readonly subscribe: Subscribe<Row, R>;
      readonly pollEvery?: undefined;
    };

type Held<Row> = ReadonlyMap<string, Row>;

const signatureOf = <Row>(rows: RowCodec<Row>, row: Row) =>
  JSON.stringify(rows.encode(row));

const diff = <Row>(
  rows: RowCodec<Row>,
  held: Held<Row>,
  list: ReadonlyArray<Row>,
) => {
  const kept = list.filter((row) => !rows.deleted(row));
  const ids = new Set(kept.map(rows.id));
  return {
    put: kept.filter((row) => {
      const before = held.get(rows.id(row));
      return (
        before === undefined ||
        signatureOf(rows, before) !== signatureOf(rows, row)
      );
    }),
    missing: [...held.keys()].filter((id) => !ids.has(id)),
  };
};

const keepOpen = <Row, R>(
  runner: Runner<Row>,
  subscribe: Subscribe<Row, R>,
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

export const snapshot = <Row, R = never>(
  options: SnapshotOptions<Row, R>,
): Strategy<Row, R> => ({
  kind: 'snapshot',
  run: (runner) =>
    Effect.suspend(() => {
      const take = (
        list: ReadonlyArray<Row>,
        held: Held<Row> = runner.held(),
      ) =>
        runner.emit({
          ...diff(runner.rows, held, list),
          remove: [],
          state: null,
          hasOlder: false,
        });
      const { fetch, subscribe } = options;
      if (fetch === undefined) return keepOpen(runner, subscribe, take);
      const catchUp = Effect.gen(function* () {
        yield* runner.phase('catching-up');
        const before = runner.held();
        yield* take(yield* fetch(), before);
      });
      return keepFresh(
        runner as Runner<unknown>,
        catchUp,
        subscribe === undefined
          ? null
          : () => Stream.runForEach(subscribe(), (list) => take(list)),
        options.pollEvery,
      );
    }),
});
