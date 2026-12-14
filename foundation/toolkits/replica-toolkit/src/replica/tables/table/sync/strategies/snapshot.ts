import { Effect, Hash, Stream } from 'effect';
import type { Duration } from 'effect';
import { keepFresh } from './strategy.js';
import type { RowCodec, Runner, Strategy } from './strategy.js';

export interface SnapshotOptions<Row, R> {
  readonly fetch: () => Effect.Effect<ReadonlyArray<Row>, unknown, R>;
  readonly subscribe?: () => Stream.Stream<ReadonlyArray<Row>, unknown, R>;
  readonly pollEvery?: Duration.Input;
}

type Seen = Readonly<Record<string, string>>;

const signatureOf = <Row>(rows: RowCodec<Row>, row: Row) =>
  String(Hash.string(JSON.stringify(rows.encode(row)) ?? ''));

const diff = <Row>(
  rows: RowCodec<Row>,
  seen: Seen,
  list: ReadonlyArray<Row>,
) => {
  const next: Record<string, string> = {};
  const put: Array<Row> = [];
  for (const row of list) {
    if (rows.deleted(row)) continue;
    const id = rows.id(row);
    const signature = signatureOf(rows, row);
    next[id] = signature;
    if (seen[id] !== signature) put.push(row);
  }
  const missing = Object.keys(seen).filter((id) => !(id in next));
  return { next, put, missing };
};

export const snapshot = <Row, R = never>(
  options: SnapshotOptions<Row, R>,
): Strategy<Row, R> => ({
  kind: 'snapshot',
  run: (runner) =>
    Effect.suspend(() => {
      const { rows } = runner;
      const saved = runner.saved as { readonly seen?: Seen } | undefined;
      let seen: Seen = saved?.seen ?? {};
      const take = (list: ReadonlyArray<Row>) =>
        Effect.suspend(() => {
          const { next, put, missing } = diff(rows, seen, list);
          seen = next;
          return runner.emit({
            put,
            remove: [],
            missing,
            state: { seen },
            hasOlder: false,
          });
        });
      const catchUp = Effect.gen(function* () {
        yield* runner.phase('catching-up');
        yield* take(yield* options.fetch());
      });
      const { subscribe } = options;
      return keepFresh(
        runner as Runner<unknown>,
        catchUp,
        subscribe === undefined
          ? null
          : () => Stream.runForEach(subscribe(), take),
        options.pollEvery,
      );
    }),
});
