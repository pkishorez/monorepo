import { Effect, Stream } from 'effect';
import type { Duration } from 'effect';
import {
  keepFresh,
  keepOpen,
  markOf,
  newestOf,
  ordering,
  savedOr,
  split,
} from './strategy.js';
import type { Runner, Strategy } from './strategy.js';

type Fetch<Row, R> = (input: {
  readonly after: Row | null;
}) => Effect.Effect<ReadonlyArray<Row>, unknown, R>;

type Subscribe<Row, R> = (input: {
  readonly after: Row | null;
}) => Stream.Stream<ReadonlyArray<Row>, unknown, R>;

/**
 * What `Sync.oldToNew` reads the rows after its cursor with: `fetch`,
 * `subscribe`, or both.
 *
 * With only `subscribe`, its first batch is every row after the cursor, empty
 * when there is none.
 */
export type OldToNewOptions<Row, R> =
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

const cursorOf = <Row>(runner: Runner<Row>): Row | null => {
  const saved = runner.saved as { readonly cursor?: unknown } | undefined;
  return saved?.cursor === undefined || saved.cursor === null
    ? null
    : savedOr(() => runner.rows.decode(saved.cursor), null);
};

export const oldToNew = <Row, R = never>(
  options: OldToNewOptions<Row, R>,
): Strategy<Row, R> => ({
  kind: 'oldToNew',
  run: (runner) =>
    Effect.suspend(() => {
      const { rows } = runner;
      let cursor = cursorOf(runner);
      const take = (batch: ReadonlyArray<Row>) =>
        Effect.suspend(() => {
          const newest = newestOf(rows, batch);
          if (
            newest !== null &&
            (cursor === null || ordering(rows)(newest, cursor) >= 0)
          )
            cursor = newest;
          return runner.emit({
            ...split(rows, batch),
            state: { cursor: cursor === null ? null : rows.encode(cursor) },
            hasOlder: false,
          });
        });
      const { fetch, subscribe } = options;
      if (fetch === undefined)
        return keepOpen(runner, () => subscribe({ after: cursor }), take);
      const catchUp = Effect.gen(function* () {
        yield* runner.phase('catching-up');
        while (true) {
          const before = markOf(rows, cursor);
          const page = yield* fetch({ after: cursor });
          yield* take(page);
          if (page.length === 0 || markOf(rows, cursor) === before) return;
        }
      });
      return keepFresh(
        runner as Runner<unknown>,
        catchUp,
        subscribe === undefined
          ? null
          : () => Stream.runForEach(subscribe({ after: cursor }), take),
        options.pollEvery,
      );
    }),
});
