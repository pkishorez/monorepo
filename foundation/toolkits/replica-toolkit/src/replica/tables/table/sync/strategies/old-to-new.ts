import { Effect, Stream } from 'effect';
import type { Duration } from 'effect';
import {
  keepFresh,
  markOf,
  newestOf,
  ordering,
  savedOr,
  split,
} from './strategy.js';
import type { Runner, Strategy } from './strategy.js';

export interface OldToNewOptions<Row, R> {
  readonly fetch: (input: {
    readonly after: Row | null;
  }) => Effect.Effect<ReadonlyArray<Row>, unknown, R>;
  readonly subscribe?: (input: {
    readonly after: Row | null;
  }) => Stream.Stream<ReadonlyArray<Row>, unknown, R>;
  readonly pollEvery?: Duration.Input;
}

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
      const catchUp = Effect.gen(function* () {
        yield* runner.phase('catching-up');
        while (true) {
          const before = markOf(rows, cursor);
          const page = yield* options.fetch({ after: cursor });
          yield* take(page);
          if (page.length === 0 || markOf(rows, cursor) === before) return;
        }
      });
      const { subscribe } = options;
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
