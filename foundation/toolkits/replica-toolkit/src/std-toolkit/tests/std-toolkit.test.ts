import { EntityESchema, ESchema } from '@kestack/std-toolkit/eschema';
import { createLiveQueryCollection, eq } from '@tanstack/db';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import type { Entity, SingletonEntity } from '@kestack/std-toolkit/core';
import { Partition, Replica, Sync } from '../../index.js';
import { ReplicaMemory } from '../../storage/memory.js';
import { stdEntity, stdRow, stdSingle } from '../index.js';
import type { StdRow } from '../index.js';

const Wallet = EntityESchema.make('Wallet', 'walletId', {
  name: Schema.String,
})
  .evolve('v2', { balance: Schema.Finite }, (v1) => ({ ...v1, balance: 0 }))
  .build();
type Wallet = typeof Wallet.Type;

const Settings = ESchema.make('Settings', { theme: Schema.String }).build();
type Settings = typeof Settings.Type;

const AccountGroup = Replica.root().child('account');

const wallet = (
  walletId: string,
  balance: number,
  _u: string,
  _d = false,
): Entity<Wallet> => ({
  value: { walletId, name: walletId, balance },
  meta: { _e: 'Wallet', _v: 'v2', _u, _d },
});

const tick = Effect.promise(
  () => new Promise<void>((resolve) => setTimeout(resolve, 1)),
);

const eventually = (check: () => void) =>
  Effect.gen(function* () {
    let last: unknown;
    for (let at = 0; at < 200; at++) {
      try {
        check();
        return;
      } catch (error) {
        last = error;
      }
      yield* tick;
    }
    throw last;
  });

const live = <T extends object>(source: any) =>
  Effect.acquireRelease(
    Effect.promise(async () => {
      const query = createLiveQueryCollection({
        query: (q: any) => q.from({ row: source }),
        startSync: true,
        gcTime: 0,
      });
      await query.preload();
      return query as unknown as { readonly toArray: ReadonlyArray<T> } & {
        cleanup: () => Promise<void>;
      };
    }),
    (query) => Effect.promise(() => query.cleanup()),
  );

const timed = <A, E>(effect: Effect.Effect<A, E, any>) =>
  Effect.runPromise(
    Effect.scoped(effect).pipe(
      Effect.provide(TestClock.layer()),
    ) as Effect.Effect<A>,
  );

describe('stdEntity', () => {
  it('keeps an entity as its envelope and reads an older version forward', () => {
    const { schema } = stdEntity(Wallet);
    const row = {
      walletId: 'w1',
      name: 'Cash',
      balance: 5,
      _u: 'u1',
      _d: false,
    };
    expect(Schema.encodeSync(schema)(row)).toEqual({
      value: { walletId: 'w1', name: 'Cash', balance: 5 },
      meta: { _e: 'Wallet', _v: 'v2', _u: 'u1', _d: false },
    });
    expect(
      Schema.decodeUnknownSync(schema)({
        value: { walletId: 'w1', name: 'Cash' },
        meta: { _e: 'Wallet', _v: 'v1', _u: 'u0', _d: false },
      }),
    ).toEqual({
      walletId: 'w1',
      name: 'Cash',
      balance: 0,
      _u: 'u0',
      _d: false,
    });
  });

  it('syncs envelopes by _u and drops the ones marked _d', () =>
    timed(
      Effect.gen(function* () {
        const server: Record<string, Array<Entity<Wallet>>> = {
          x: [wallet('a', 1, '01'), wallet('b', 2, '02')],
        };
        const Wallets = Replica.collection('wallets', {
          group: AccountGroup,
          ...stdEntity(Wallet),
          sync: ({ account }) =>
            Sync.oldToNew({
              fetch: ({ after }) =>
                Effect.sync(() =>
                  (server[account] ?? [])
                    .filter(
                      (entity) => after === null || entity.meta._u > after._u,
                    )
                    .map(stdRow),
                ),
              pollEvery: '10 seconds',
            }),
        });
        const context = yield* Layer.build(
          Wallets.layer.pipe(Layer.provideMerge(ReplicaMemory.layer())),
        );
        yield* Effect.gen(function* () {
          const wallets = yield* Wallets;
          const view = yield* live<Wallet>(wallets.at({ account: 'x' }));
          yield* eventually(() =>
            expect(view.toArray.map((row) => row.walletId).sort()).toEqual([
              'a',
              'b',
            ]),
          );
          server.x!.push(wallet('a', 1, '03', true), wallet('c', 7, '04'));
          yield* TestClock.adjust('10 seconds');
          yield* eventually(() =>
            expect(
              view.toArray.map((row) => Replica.value(row as Wallet & object)),
            ).toEqual(
              expect.arrayContaining([
                { walletId: 'b', name: 'b', balance: 2, _u: '02', _d: false },
                { walletId: 'c', name: 'c', balance: 7, _u: '04', _d: false },
              ]),
            ),
          );
          expect(view.toArray).toHaveLength(2);
        }).pipe(Effect.provideContext(context));
      }),
    ));
  it('reads a partition back from disk by its decoded field', () =>
    timed(
      Effect.gen(function* () {
        const shared = ReplicaMemory.shared();
        let online = true;
        const define = () =>
          Replica.collection('wallets', {
            ...stdEntity(Wallet),
            partitions: [
              Partition.by(['name'], ({ name }) =>
                Sync.oldToNew<StdRow<Wallet>>({
                  fetch: ({ after }) =>
                    !online
                      ? Effect.never
                      : Effect.succeed(
                          after === null ? [stdRow(wallet(name, 1, '01'))] : [],
                        ),
                }),
              ),
            ],
          });
        const read = (Wallets: ReturnType<typeof define>) =>
          Effect.gen(function* () {
            const context = yield* Layer.build(
              Wallets.layer.pipe(Layer.provideMerge(shared.layer())),
            );
            return yield* Effect.gen(function* () {
              const wallets = yield* Wallets;
              const query = yield* Effect.acquireRelease(
                Effect.promise(async () => {
                  const made = createLiveQueryCollection({
                    query: (q: any) =>
                      q
                        .from({ row: wallets.at() })
                        .where(({ row }: any) => eq(row.name, 'cash')),
                    startSync: true,
                    gcTime: 0,
                  });
                  await made.preload();
                  return made;
                }),
                (made) => Effect.promise(() => made.cleanup()),
              );
              yield* eventually(() => expect(query.toArray).toHaveLength(1));
              return query.toArray.map((row: any) => row.walletId);
            }).pipe(Effect.provideContext(context));
          });
        expect(yield* Effect.scoped(read(define()))).toEqual(['cash']);
        online = false;
        expect(yield* Effect.scoped(read(define()))).toEqual(['cash']);
      }),
    ));
});

describe('stdSingle', () => {
  it('reads a SingleEntity through fetch, flattened by stdRow', () =>
    timed(
      Effect.gen(function* () {
        const stored: SingletonEntity<Settings> = {
          value: { theme: 'dark' },
          meta: { _e: 'Settings', _v: 'v1', _u: '01' },
        };
        const CurrentSettings = Replica.single('settings', {
          group: AccountGroup,
          ...stdSingle(Settings),
          fetch: () => Effect.succeed(stdRow(stored)),
        });
        const context = yield* Layer.build(
          CurrentSettings.layer.pipe(Layer.provideMerge(ReplicaMemory.layer())),
        );
        const result = yield* CurrentSettings.effect
          .snapshot({ account: 'x' })
          .pipe(Effect.provideContext(context));
        expect(result).toMatchObject({
          _tag: 'Success',
          value: { theme: 'dark', _u: '01' },
        });
        expect(
          Schema.encodeSync(stdSingle(Settings).schema)({
            theme: 'light',
            _u: '02',
          }),
        ).toEqual({
          value: { theme: 'light' },
          meta: { _e: 'Settings', _v: 'v1', _u: '02' },
        });
      }),
    ));
});
