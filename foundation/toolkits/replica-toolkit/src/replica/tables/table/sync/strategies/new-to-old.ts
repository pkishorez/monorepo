import { Duration, Effect, Semaphore, Stream } from 'effect';
import {
  afterNewer,
  afterNewest,
  afterOlder,
  canStep,
  decode,
  encode,
  hasOlder,
  settledOf,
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
  readonly settleWindow?: Duration.Input;
}

type Step<Row> = (state: Stretches<Row>) => Stretches<Row>;

const millisOf = (input: Duration.Input | undefined) =>
  input === undefined ? 0 : Duration.toMillis(Duration.fromInputUnsafe(input));

export const newToOld = <Row, R = never>(
  options: NewToOldOptions<Row, R>,
): Strategy<Row, R> => ({
  kind: 'newToOld',
  run: (runner) =>
    Effect.suspend(() => {
      const { rows } = runner;
      const windowMillis = millisOf(options.settleWindow);
      const applying = Semaphore.makeUnsafe(1);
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
        apply(page, (current) =>
          afterNewer(rows, current, page, settledOf(rows, page, windowMillis)),
        );

      const newest = Effect.flatMap(
        options.fetchOlder({ before: null }),
        (page) =>
          apply(page, (current) =>
            afterNewest(
              rows,
              current,
              page,
              settledOf(rows, page, windowMillis),
            ),
          ),
      );

      const stepOlder = Effect.suspend(() => {
        const upper = state.list.at(-1);
        if (upper === undefined || !canStep(state)) return Effect.void;
        return Effect.flatMap(
          options.fetchOlder({ before: upper.low }),
          (page) => apply(page, (current) => afterOlder(rows, current, page)),
        );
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
        for (let pages = 1; pages < (options.initialPages ?? 1); pages++) {
          if (!canStep(state)) break;
          yield* stepOlder;
        }
        while (state.list.length > 1) yield* stepOlder;
        yield* Effect.all([forward, runner.older(stepOlder)], {
          concurrency: 'unbounded',
          discard: true,
        });
      });
    }),
});
