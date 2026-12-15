import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { newToOld, oldToNew } from '../index.js';
import type { Pulled, Strategy } from '../index.js';

type Row = { readonly id: string; readonly at: number };

const row = (at: number): Row => ({ id: `t${at}`, at });
const ids = (rows: ReadonlyArray<Row>) => rows.map(({ id }) => id);

const collect = async (strategy: Strategy<Row>, saved?: unknown) => {
  const pulled: Array<Pulled<Row>> = [];
  await Effect.runPromise(
    strategy.run({
      rows: {
        id: ({ id }) => id,
        version: ({ at }) => at,
        deleted: () => false,
        encode: (value) => value,
        decode: (value) => value as Row,
      },
      saved,
      held: () => new Map(),
      emit: (each) => Effect.sync(() => void pulled.push(each)),
      phase: () => Effect.void,
      recovered: Effect.void,
      older: () => Effect.void,
    }),
  );
  return pulled;
};

const stretches = (pulled: Pulled<Row>) =>
  (
    pulled.state as {
      readonly stretches: ReadonlyArray<{
        readonly low: Row;
        readonly high: Row;
      }>;
    }
  ).stretches.map(({ low, high }) => [low.id, high.id]);

const backend = (held: ReadonlyArray<Row>, pageSize = 2) => ({
  fetchNewer: ({ after }: { readonly after: Row | null }) =>
    Effect.succeed(
      held
        .filter(({ at }) => after === null || at > after.at)
        .slice(0, pageSize),
    ),
  fetchOlder: ({ before }: { readonly before: Row | null }) =>
    Effect.succeed(
      held
        .toReversed()
        .filter(({ at }) => before === null || at < before.at)
        .slice(0, pageSize),
    ),
});

describe('oldToNew', () => {
  it('stops when a backend that includes the cursor repeats its last page', async () => {
    const pulled = await collect(
      oldToNew({ fetch: () => Effect.succeed([row(1)]) }),
    );
    expect(pulled.map(({ put }) => ids(put))).toEqual([['t1'], ['t1']]);
  });
});

describe('newToOld', () => {
  it('shows the newest page first after a reload, then fills the gap below it', async () => {
    const pulled = await collect(
      newToOld(backend([1, 2, 3, 4, 5, 6, 7].map(row))),
      { stretches: [{ low: row(1), high: row(2) }], reachedOldest: true },
    );
    expect(ids(pulled[0]!.put)).toEqual(['t7', 't6']);
    expect(stretches(pulled[0]!)).toEqual([
      ['t1', 't2'],
      ['t6', 't7'],
    ]);
    expect(pulled.flatMap(({ put }) => ids(put))).toEqual(
      expect.arrayContaining(['t3', 't4', 't5']),
    );
    expect(stretches(pulled.at(-1)!)).toEqual([['t1', 't7']]);
  });
});
