import {
  EntityESchema,
  findOutdatedVersion,
} from '@kestack/std-toolkit/eschema';
import { Effect, Exit, Layer, Schema, Scope, Stream } from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import type { Entity } from '@kestack/std-toolkit/core';
import { Replica, Sync } from '../../index.js';
import { ReplicaMemory } from '../../storage/memory.js';
import { stdEntity, stdRow } from '../index.js';
import type { StdRow } from '../index.js';

const known = EntityESchema.make('Wallet', 'walletId', { name: Schema.String });
const OldWallet = known.build();
const NewWallet = known
  .evolve('v2', { color: Schema.String }, (v1) => ({ ...v1, color: 'red' }))
  .build();

type App = typeof OldWallet | typeof NewWallet;
type Row = StdRow<typeof OldWallet.Type>;

interface Sent {
  readonly value: object;
  readonly meta: {
    readonly _e: string;
    readonly _v: string;
    readonly _u: string;
    readonly _d: boolean;
  };
}

const sent = (walletId: string, _u: string, _v = 'v1'): Sent => ({
  value:
    _v === 'v1'
      ? { walletId, name: walletId }
      : { walletId, name: walletId, color: 'blue' },
  meta: { _e: 'Wallet', _v, _u, _d: false },
});

const backend = (rows: ReadonlyArray<Sent>) => {
  const server = { rows: [...rows], asked: 0, online: true };
  const answer = (app: App, keep: (sent: Sent) => boolean) =>
    Effect.suspend(() => {
      server.asked += 1;
      if (!server.online) return Effect.never;
      return Schema.decodeUnknownEffect(
        Schema.Array(
          app.entity as Schema.Codec<Entity<typeof OldWallet.Type>, any>,
        ),
      )(server.rows.filter(keep));
    }).pipe(Effect.map((page): ReadonlyArray<Row> => page.map(stdRow)));
  const newer = (app: App) => (after: Row | null) =>
    answer(app, ({ meta }) => after === null || meta._u > after._u);
  const older = (app: App) => (before: Row | null) =>
    answer(app, ({ meta }) => before === null || meta._u < before._u);
  return Object.assign(server, { newer, older });
};

type Backend = ReturnType<typeof backend>;

const strategies = {
  oldToNew: (server: Backend, app: App) =>
    Sync.oldToNew<Row>({
      fetch: ({ after }) => server.newer(app)(after),
      pollEvery: '10 seconds',
    }),
  newToOld: (server: Backend, app: App) =>
    Sync.newToOld<Row>({
      fetchOlder: ({ before }) => server.older(app)(before),
      fetchNewer: ({ after }) => server.newer(app)(after),
      pollEvery: '10 seconds',
    }),
  snapshot: (server: Backend, app: App) =>
    Sync.snapshot<Row>({
      fetch: () => server.newer(app)(null),
      pollEvery: '10 seconds',
    }),
};

type Kind = keyof typeof strategies;

const kinds = Object.keys(strategies) as ReadonlyArray<Kind>;

const tick = Effect.promise(
  () => new Promise<void>((resolve) => setTimeout(resolve, 1)),
);

const eventually = (check: () => void) =>
  Effect.gen(function* () {
    for (let at = 0; ; at++) {
      try {
        return check();
      } catch (error) {
        if (at > 200) throw error;
      }
      yield* tick;
    }
  });

const pause = Effect.gen(function* () {
  for (let at = 0; at < 10; at++) yield* tick;
});

const openIn = (
  world: ReturnType<typeof ReplicaMemory.shared>,
  server: Backend,
  app: App,
  kind: Kind,
) =>
  Effect.gen(function* () {
    const Wallets = Replica.collection('wallets', {
      ...stdEntity(app as typeof OldWallet),
      sync: () => strategies[kind](server, app),
    });
    const All = Replica.query('all-wallets', {
      requires: { wallets: Wallets },
      query:
        (_args, { wallets }) =>
        (q) =>
          q.from({ wallet: wallets.at() }),
    });
    const scope = yield* Scope.fork(yield* Effect.scope);
    const results: Array<any> = [];
    const context = yield* Layer.build(
      Wallets.layer.pipe(Layer.provideMerge(world.layer())),
    ).pipe(Scope.provide(scope));
    yield* Effect.forkIn(
      Stream.runForEach(All.effect.stream({}), (result) =>
        Effect.sync(() => void results.push(result)),
      ).pipe(Effect.provideContext(context)),
      scope,
    );
    return {
      now: () => results.at(-1),
      ids: () =>
        (results.at(-1)?.value ?? [])
          .map((row: Row) => row.walletId)
          .sort()
          .join(),
      context,
      Wallets,
      close: Scope.close(scope, Exit.void),
    };
  });

const timed = <A>(effect: Effect.Effect<A, unknown, Scope.Scope>) =>
  Effect.runPromise(
    Effect.scoped(effect).pipe(Effect.provide(TestClock.layer())),
  );

describe.each(kinds)('a row newer than the app knows, %s', (kind) => {
  it('fails the answer that holds it, keeps the saved rows, and backs off', () =>
    timed(
      Effect.gen(function* () {
        const server = backend([sent('a', '01'), sent('b', '02')]);
        const world = ReplicaMemory.shared();
        const tab = yield* openIn(world, server, OldWallet, kind);
        yield* eventually(() => expect(tab.ids()).toBe('a,b'));
        yield* eventually(() =>
          expect(tab.now()).toMatchObject({ _tag: 'Success', fetching: false }),
        );
        yield* pause;

        server.rows.push(sent('c', '03'), sent('d', '04', 'v2'));
        for (const [failures, wait] of [
          [1, '10 seconds'],
          [2, '1 second'],
          [3, '2 seconds'],
        ] as const) {
          yield* TestClock.adjust(wait);
          yield* eventually(() =>
            expect(tab.now()).toMatchObject({ _tag: 'Failure', failures }),
          );
          yield* pause;
        }
        expect(tab.now().error.message).toContain('Unknown schema version: v2');
        expect(tab.ids()).toBe('a,b');
        const { asked } = server;
        yield* TestClock.adjust('3 seconds');
        yield* pause;
        expect(server.asked).toBe(asked);

        server.rows.pop();
        yield* TestClock.adjust('1 second');
        yield* eventually(() =>
          expect(tab.now()).toMatchObject({ _tag: 'Success' }),
        );
        yield* eventually(() => expect(tab.ids()).toBe('a,b,c'));
      }),
    ));

  it('starts over where a newer app saved the rows and the place it had read to', () =>
    timed(
      Effect.gen(function* () {
        const server = backend([sent('a', '01'), sent('b', '02')]);
        const world = ReplicaMemory.shared();
        const newer = yield* openIn(world, server, NewWallet, kind);
        yield* eventually(() =>
          expect(newer.now()).toMatchObject({
            _tag: 'Success',
            fetching: false,
          }),
        );
        yield* pause;
        yield* newer.close;

        const older = yield* openIn(world, server, OldWallet, kind);
        yield* eventually(() =>
          expect(older.now()).toMatchObject({
            _tag: 'Success',
            fetching: false,
          }),
        );
        yield* eventually(() => expect(older.ids()).toBe('a,b'));
      }),
    ));

  it('is left out, in memory and on disk, and the others stay', () =>
    timed(
      Effect.gen(function* () {
        const server = backend([sent('a', '01'), sent('b', '02')]);
        const world = ReplicaMemory.shared();
        const older = yield* openIn(world, server, OldWallet, kind);
        yield* eventually(() => expect(older.ids()).toBe('a,b'));
        const newer = yield* openIn(world, server, NewWallet, kind);
        yield* eventually(() => expect(newer.ids()).toBe('a,b'));
        yield* newer.Wallets.effect
          .upsert([
            {
              walletId: 'c',
              name: 'c',
              color: 'blue',
              _u: '03',
              _d: false,
            } as Row,
          ])
          .pipe(Effect.provideContext(newer.context));
        yield* eventually(() => expect(newer.ids()).toBe('a,b,c'));
        yield* pause;
        expect(older.ids()).toBe('a,b');
        expect(older.now()._tag).toBe('Success');
        yield* newer.close;
        yield* older.close;

        server.online = false;
        const again = yield* openIn(world, server, OldWallet, kind);
        yield* eventually(() => expect(again.ids()).toBe('a,b'));
      }),
    ));

  it('holds a newer tab back only until the older tab closes', () =>
    timed(
      Effect.gen(function* () {
        const server = backend([sent('a', '01')]);
        const world = ReplicaMemory.shared();
        const older = yield* openIn(world, server, OldWallet, kind);
        yield* eventually(() => expect(older.ids()).toBe('a'));
        server.rows.push(sent('b', '02', 'v2'));
        const newer = yield* openIn(world, server, NewWallet, kind);
        yield* pause;
        yield* TestClock.adjust('10 seconds');
        yield* eventually(() => expect(older.now()._tag).toBe('Failure'));
        yield* pause;
        expect(newer.ids()).toBe('a');
        yield* older.close;
        yield* eventually(() => expect(newer.ids()).toBe('a,b'));
        yield* eventually(() => expect(newer.now()._tag).toBe('Success'));
      }),
    ));
});

describe('the failure of an answer newer than the app knows', () => {
  it('says which version it met', () =>
    timed(
      Effect.gen(function* () {
        const server = backend([sent('a', '01', 'v2')]);
        const exit = yield* Effect.exit(server.newer(OldWallet)(null));
        expect(findOutdatedVersion(exit)).toMatchObject({
          schema: 'Wallet',
          version: 'v2',
          latestVersion: 'v1',
        });
      }),
    ));
});
