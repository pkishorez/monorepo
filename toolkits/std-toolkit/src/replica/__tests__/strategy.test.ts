import { Effect, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type { Entity } from '../../core/index.js';
import { newToOld, oldToNew } from '../shared/strategy/index.js';

/*
 * oldToNew and newToOld, run on their own against a Backend that answers in
 * pages: what each reads, in what order, and the cursor it keeps.
 */

type Wire = Entity<unknown>;

/** `_u` as an ISO time `seconds` after a fixed start, so order and time agree. */
const at = (seconds: number) =>
  new Date(Date.UTC(2026, 0, 1, 0, 0, seconds)).toISOString();

const todo = (id: string, seconds: number): Wire => ({
  value: { id },
  meta: { _e: 'Todo', _v: 'v1', _u: at(seconds), _d: false },
});

const idOf = (entity: Wire) => (entity.value as { readonly id: string }).id;
const ids = (entities: ReadonlyArray<Wire>) => entities.map(idOf);

const makeBackend = (initial: ReadonlyArray<Wire>, pageSize = 2) => {
  const held = [...initial];
  const sorted = () =>
    [...held].sort((left, right) => (left.meta._u < right.meta._u ? -1 : 1));
  return {
    add: (...entities: Wire[]) => held.push(...entities),
    fetch: ({ after }: { readonly after: Wire | null }) =>
      Effect.sync(() =>
        sorted()
          .filter((each) => after === null || each.meta._u > after.meta._u)
          .slice(0, pageSize),
      ),
    fetchOlder: ({ before }: { readonly before: Wire | null }) =>
      Effect.sync(() =>
        sorted()
          .reverse()
          .filter((each) => before === null || each.meta._u < before.meta._u)
          .slice(0, pageSize),
      ),
  };
};

type Runnable<S> = {
  readonly initial: S;
  readonly run: (input: {
    readonly key: undefined;
    readonly state: S;
  }) => Stream.Stream<
    { readonly entities: ReadonlyArray<Wire>; readonly state: S },
    unknown
  >;
};

const collect = <S>(
  strategy: Runnable<S>,
  { state, take }: { readonly state?: S; readonly take?: number } = {},
) => {
  const pulled = strategy.run({
    key: undefined,
    state: state ?? strategy.initial,
  });
  return Effect.runPromise(
    Stream.runCollect(take === undefined ? pulled : Stream.take(pulled, take)),
  );
};

describe('oldToNew', () => {
  it('catches up page by page, keeping the newest Entity as its cursor, then ends', async () => {
    const backend = makeBackend([todo('a', 1), todo('b', 2), todo('c', 3)]);
    const pulled = await collect(oldToNew({ fetch: backend.fetch }));
    expect(pulled.map((each) => ids(each.entities))).toEqual([
      ['a', 'b'],
      ['c'],
    ]);
    expect(idOf(pulled.at(-1)!.state.cursor!)).toBe('c');
  });

  it('resumes after the saved cursor', async () => {
    const backend = makeBackend([todo('a', 1), todo('b', 2), todo('c', 3)]);
    const pulled = await collect(oldToNew({ fetch: backend.fetch }), {
      state: { cursor: todo('b', 2) },
    });
    expect(pulled.flatMap((each) => ids(each.entities))).toEqual(['c']);
  });

  it('stops when a Backend that includes the cursor repeats its last page', async () => {
    const pulled = await collect(
      oldToNew({ fetch: () => Effect.succeed([todo('a', 1)]) }),
    );
    expect(pulled.map((each) => ids(each.entities))).toEqual([['a'], ['a']]);
  });

  it('keeps its cursor the Settle Window behind what it read', async () => {
    const backend = makeBackend(
      [todo('a', 1), todo('b', 8), todo('c', 10)],
      10,
    );
    const pulled = await collect(
      oldToNew({ fetch: backend.fetch, settleWindow: '5 seconds' }),
    );
    expect(idOf(pulled.at(-1)!.state.cursor!)).toBe('a');
  });

  it('reads the Settle Window again on every poll', async () => {
    const backend = makeBackend([todo('a', 1), todo('b', 8)], 10);
    const pulled = await collect(
      oldToNew({
        fetch: backend.fetch,
        pollEvery: '1 millis',
        settleWindow: '5 seconds',
      }),
      { take: 2 },
    );
    expect(pulled.map((each) => ids(each.entities))).toEqual([
      ['a', 'b'],
      ['b'],
    ]);
  });

  it('subscribes from the saved cursor and opens a feed that ended again', async () => {
    const afters: Array<string | null> = [];
    const pulled = await collect(
      oldToNew({
        subscribe: ({ after }) => {
          afters.push(after === null ? null : idOf(after));
          return Stream.make([after === null ? todo('a', 1) : todo('b', 2)]);
        },
      }),
      { take: 2 },
    );
    expect(pulled.flatMap((each) => ids(each.entities))).toEqual(['a', 'b']);
    expect(afters).toEqual([null, 'a']);
  });

  it('catches up with fetch, then subscribes after the newest read', async () => {
    const backend = makeBackend([todo('a', 1), todo('b', 2), todo('c', 3)]);
    const afters: Array<string | null> = [];
    const pulled = await collect(
      oldToNew({
        fetch: backend.fetch,
        subscribe: ({ after }) => {
          afters.push(after === null ? null : idOf(after));
          return Stream.make([todo('live', 4)]);
        },
      }),
      { take: 3 },
    );
    expect(pulled.flatMap((each) => ids(each.entities))).toEqual([
      'a',
      'b',
      'c',
      'live',
    ]);
    expect(afters).toEqual(['c']);
  });
});

describe('newToOld', () => {
  const rows = () =>
    [1, 2, 3, 4, 5].map((second) => todo(`t${second}`, second));
  const stretches = (state: {
    readonly slices: ReadonlyArray<{ readonly low: Wire; readonly high: Wire }>;
  }) => state.slices.map(({ low, high }) => [idOf(low), idOf(high)]);

  it('reads the newest page first, then fills in back to the oldest', async () => {
    const backend = makeBackend(rows());
    const pulled = await collect(
      newToOld({ fetch: backend.fetch, fetchOlder: backend.fetchOlder }),
    );
    expect(ids(pulled[0]!.entities)).toEqual(['t5', 't4']);
    const last = pulled.at(-1)!.state;
    expect(last.reachedOldest).toBe(true);
    expect(stretches(last)).toEqual([['t1', 't5']]);
  });

  it('shows the newest page first after a reload, then fills the gap below it', async () => {
    const backend = makeBackend(rows());
    backend.add(todo('t6', 6), todo('t7', 7));
    const pulled = await collect(
      newToOld({ fetch: backend.fetch, fetchOlder: backend.fetchOlder }),
      {
        state: {
          slices: [{ low: todo('t1', 1), high: todo('t2', 2) }],
          reachedOldest: true,
        },
      },
    );
    expect(ids(pulled[0]!.entities)).toEqual(['t7', 't6']);
    expect(stretches(pulled[0]!.state)).toEqual([
      ['t1', 't2'],
      ['t6', 't7'],
    ]);
    expect(pulled.flatMap((each) => ids(each.entities))).toEqual(
      expect.arrayContaining(['t3', 't4', 't5']),
    );
    expect(stretches(pulled.at(-1)!.state)).toEqual([['t1', 't7']]);
  });

  it('keeps one whole stretch on a reload when nothing changed', async () => {
    const backend = makeBackend(rows());
    const pulled = await collect(
      newToOld({ fetch: backend.fetch, fetchOlder: backend.fetchOlder }),
      {
        state: {
          slices: [{ low: todo('t1', 1), high: todo('t5', 5) }],
          reachedOldest: true,
        },
      },
    );
    expect(stretches(pulled.at(-1)!.state)).toEqual([['t1', 't5']]);
  });
});
