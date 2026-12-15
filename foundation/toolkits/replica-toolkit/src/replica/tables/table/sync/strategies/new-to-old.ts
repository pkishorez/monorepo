import { Effect, Semaphore, Stream } from 'effect';
import type { Duration } from 'effect';
import { waitToRetry } from './retry.js';
import {
  afterNewer,
  afterNewest,
  afterOlder,
  canStep,
  decode,
  encode,
  hasOlder,
} from './stretches.js';
import type { Stretches } from './stretches.js';
import { keepFresh, markOf, split } from './strategy.js';
import type { Runner, Strategy } from './strategy.js';

export interface NewToOldOptions<Row, R> {
  readonly fetchNewer: (input: {
    readonly after: Row | null;
  }) => Effect.Effect<ReadonlyArray<Row>, unknown, R>;
  readonly fetchOlder: (input: {
    readonly before: Row | null;
  }) => Effect.Effect<ReadonlyArray<Row>, unknown, R>;
  readonly subscribe?: (input: {
    readonly after: Row | null;
  }) => Stream.Stream<ReadonlyArray<Row>, unknown, R>;
  readonly pollEvery?: Duration.Input;
  readonly initialPages?: number;
}

type Step<Row> = (state: Stretches<Row>) => Stretches<Row>;

const untilRead = <R>(
  page: Effect.Effect<void, unknown, R>,
  failures = 1,
): Effect.Effect<void, unknown, R> =>
  Effect.catch(page, (error) =>
    Effect.logWarning('an older page failed, and is tried again', error).pipe(
      Effect.andThen(waitToRetry(failures)),
      Effect.andThen(Effect.suspend(() => untilRead(page, failures + 1))),
    ),
  );

export const newToOld = <Row, R = never>(
  options: NewToOldOptions<Row, R>,
): Strategy<Row, R> => ({
  kind: 'newToOld',
  run: (runner) =>
    Effect.suspend(() => {
      const { rows } = runner;
      const applying = Semaphore.makeUnsafe(1);
      const stepping = Semaphore.makeUnsafe(1);
      let state = decode(rows, runner.saved);
      const top = () => state.list.at(-1)?.high ?? null;

      const apply = (page: ReadonlyArray<Row>, step: Step<Row>) =>
        Semaphore.withPermit(
          applying,
          Effect.suspend(() => {
            state = step(state);
            return runner.emit({
              ...split(rows, page),
              state: encode(rows, state),
              hasOlder: hasOlder(state),
            });
          }),
        );

      const newer = (page: ReadonlyArray<Row>) =>
        apply(page, (current) => afterNewer(rows, current, page));

      const newest = Effect.flatMap(
        options.fetchOlder({ before: null }),
        (page) => apply(page, (current) => afterNewest(rows, current, page)),
      );

      const stepOlder = Semaphore.withPermit(
        stepping,
        Effect.suspend(() => {
          const upper = state.list.at(-1);
          if (upper === undefined || !canStep(state)) return Effect.void;
          return Effect.flatMap(
            options.fetchOlder({ before: upper.low }),
            (page) => apply(page, (current) => afterOlder(rows, current, page)),
          );
        }),
      );

      const fill = Effect.gen(function* () {
        for (let pages = 1; pages < (options.initialPages ?? 1); pages++) {
          if (!canStep(state)) break;
          yield* untilRead(stepOlder);
        }
        while (state.list.length > 1) yield* untilRead(stepOlder);
      });

      const catchUpNewer = Effect.gen(function* () {
        while (true) {
          const before = markOf(rows, top());
          const page = yield* options.fetchNewer({ after: top() });
          yield* newer(page);
          if (page.length === 0 || markOf(rows, top()) === before) return;
        }
      });

      const { subscribe } = options;
      const forward = keepFresh(
        runner as Runner<unknown>,
        Effect.andThen(runner.phase('catching-up'), catchUpNewer),
        subscribe === undefined
          ? null
          : () => Stream.runForEach(subscribe({ after: top() }), newer),
        options.pollEvery,
      );

      return Effect.gen(function* () {
        yield* runner.phase('catching-up');
        yield* newest;
        yield* Effect.all([forward, runner.older(stepOlder), fill], {
          concurrency: 'unbounded',
          discard: true,
        });
      });
    }),
});
