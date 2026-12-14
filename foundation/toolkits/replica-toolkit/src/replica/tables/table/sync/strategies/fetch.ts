import { Effect } from 'effect';
import type { Duration } from 'effect';
import { keepFresh, split } from './strategy.js';
import type { RowCodec, Runner, Strategy } from './strategy.js';

export const fetchOne = <Row, R = never>(
  fetch: Effect.Effect<Row, unknown, R>,
  pollEvery?: Duration.Input,
): Strategy<Row, R> => ({
  kind: 'fetch',
  run: (runner) =>
    keepFresh(
      runner as Runner<unknown>,
      Effect.gen(function* () {
        yield* runner.phase('catching-up');
        const value = yield* fetch;
        yield* runner.emit({
          ...split(runner.rows as RowCodec<Row>, [value]),
          state: null,
          hasOlder: false,
        });
      }),
      null,
      pollEvery,
    ),
});
