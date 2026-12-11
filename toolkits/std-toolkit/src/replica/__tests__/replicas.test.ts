import 'fake-indexeddb/auto';
import { Actor, Runtime } from '@kestack/kabuki';
import { Context, Effect, Exit, Layer, Schema, Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { EntityESchema } from '../../eschema/entity-eschema/index.js';
import { oldToNew } from '../shared/strategy/index.js';
import { Replica } from '../index.js';
import { Replicas } from '../engine/index.js';
import { Store } from '../shared/store/index.js';
import { IdbStore } from '../store/idb/index.js';
import { MemoryStore } from '../store/memory/index.js';
import {
  balances,
  eventually,
  makeBackend,
  makeTab,
  run,
  start,
  wallet,
  Wallet,
} from './fixtures.js';

/*
 * Replicas: each is its own Capability, bound to a Store by
 * `Replicas.layer`, once at a time; a Replica with no Key has one
 * Instance; the Store lists, removes and prunes Instances, one database
 * each.
 */

const Pref = EntityESchema.make('Pref', 'id', { value: Schema.String }).build();

const makeDevice = () => {
  const Device = Replica.make('device', {
    collections: { prefs: { schema: Pref } },
  });
  const Prefs = Replica.read('Prefs', {
    uses: [Device],
    args: Schema.Struct({}),
    query: () => (q) => q.from({ p: Device.at().prefs }),
  });
  return { Device, Prefs };
};

describe('Replicas', () => {
  it('gives a Replica with no Key one Instance, read at once with nothing to sync', () =>
    run(
      Effect.gen(function* () {
        const { Device, Prefs } = makeDevice();
        const Page = Actor.define('Prefs', {
          requires: [Device],
          data: { prefs: Prefs.result },
        }).build({ data: { prefs: Prefs.follow(() => ({})) } });
        const runtime = yield* Runtime.scoped(Page, {
          layer: Replicas.layer([Device], MemoryStore.make()),
        });
        expect(Device.at()).toBe(Device.at());
        const data = () =>
          runtime.root.data as unknown as {
            readonly prefs: { readonly value: unknown };
          };
        // A local Collection has nothing to sync: an empty answer is believed.
        yield* eventually(() =>
          expect(data().prefs.value).toMatchObject({
            _tag: 'Success',
            value: [],
            stale: false,
          }),
        );
      }),
    ));

  it('binds groups of Replicas to different Stores', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Wallet, wallet('w1', 'a', 100));
        const tab = makeTab(backend);
        const { Device } = makeDevice();
        const pockets = MemoryStore.make({ name: 'pockets' });
        const devices = MemoryStore.make({ name: 'devices' });
        const both = Layer.mergeAll(
          Replicas.layer([tab.Pocket], pockets),
          Replicas.layer([Device], devices),
        );
        const runtime = yield* Runtime.scoped(tab.PageLive, { layer: both });
        yield* eventually(() =>
          expect(
            balances(
              (runtime.root.data as unknown as { wallets: { value: unknown } })
                .wallets as never,
            ),
          ).toEqual({ w1: 100 }),
        );
        expect(Device.at().prefs.size).toBe(0);
        const listed = yield* Effect.all([
          Effect.flatMap(Store, (store) => store.list).pipe(
            Effect.provide(pockets),
          ),
          Effect.flatMap(Store, (store) => store.list).pipe(
            Effect.provide(devices),
          ),
        ]);
        expect(listed).toEqual([
          [{ replica: 'pocket', key: 'a' }],
          [{ replica: 'device', key: '' }],
        ]);
      }),
    ));

  it('binds a Replica again while the first binding lives: the newest is used, and the one before it comes back once it goes', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        const tab = makeTab(backend);
        const build = (store: ReturnType<typeof MemoryStore.make>) =>
          Effect.gen(function* () {
            const scope = yield* Scope.make();
            yield* Layer.buildWithScope(
              Replicas.layer([tab.Pocket], store),
              scope,
            );
            return scope;
          });
        const first = yield* build(MemoryStore.make({ name: 'first' }));
        const firstAt = tab.Pocket.at('a');
        const second = yield* build(MemoryStore.make({ name: 'second' }));
        const secondAt = tab.Pocket.at('a');
        expect(secondAt).not.toBe(firstAt);
        yield* Scope.close(second, Exit.void);
        expect(tab.Pocket.at('a')).toBe(firstAt);
        // Out of order: the older goes first, and the newer stays.
        const third = yield* build(MemoryStore.make({ name: 'third' }));
        const thirdAt = tab.Pocket.at('a');
        yield* Scope.close(first, Exit.void);
        expect(tab.Pocket.at('a')).toBe(thirdAt);
        yield* Scope.close(third, Exit.void);
        expect(() => tab.Pocket.at('a')).toThrow(/not bound/);
      }),
    ));

  it('reads on in an app made again before the last one is gone, as a remount does', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Wallet, wallet('w1', 'a', 100));
        const tab = makeTab(backend);
        const store = MemoryStore.make();
        const last = yield* Scope.make();
        const before = yield* start(tab, store).pipe(Scope.provide(last));
        yield* eventually(() =>
          expect(balances(before.wallets())).toEqual({ w1: 100 }),
        );
        const page = yield* start(tab, store);
        yield* Scope.close(last, Exit.void);
        backend.put(Wallet, wallet('w1', 'a', 70));
        yield* eventually(() =>
          expect(balances(page.wallets())).toEqual({ w1: 70 }),
        );
      }),
    ));

  it('binds anew on a Fork and on a stop and start, when an Actor provides it', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Wallet, wallet('w1', 'a', 100));
        const tab = makeTab(backend);
        const store = MemoryStore.make();
        const Shell = Actor.define('Shell', {}).build({
          provides: {
            capabilities: [tab.Pocket],
            layer: () => Replicas.layer([tab.Pocket], store),
          },
          children: { page: Actor.child(tab.PageLive) },
        });
        const app = yield* Runtime.scoped(Shell);
        const wallets = () =>
          balances(
            (
              app.root.children as unknown as {
                readonly page: { readonly data: { readonly wallets: never } };
              }
            ).page.data.wallets,
          );
        yield* eventually(() => expect(wallets()).toEqual({ w1: 100 }));

        // A Fork from where it is now: the tree stops and starts again.
        yield* Effect.promise(() =>
          app.follow(app.snapshot, { restart: true }),
        );
        backend.put(Wallet, wallet('w1', 'a', 70));
        yield* eventually(() => expect(wallets()).toEqual({ w1: 70 }));

        yield* Effect.promise(() => app.stop());
        expect(() => tab.Pocket.at('a')).toThrow(/not bound/);
        yield* Effect.promise(() => app.start());
        backend.put(Wallet, wallet('w1', 'a', 40));
        yield* eventually(() => expect(wallets()).toEqual({ w1: 40 }));
      }),
    ));

  it('takes the Store from the app when none is given', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Wallet, wallet('w1', 'a', 100));
        const tab = makeTab(backend);
        const runtime = yield* Runtime.scoped(tab.PageLive, {
          layer: Replicas.layer([tab.Pocket]).pipe(
            Layer.provide(MemoryStore.make()),
          ),
        });
        yield* eventually(() =>
          expect(
            balances(
              (runtime.root.data as unknown as { wallets: never }).wallets,
            ),
          ).toEqual({ w1: 100 }),
        );
      }),
    ));
});

describe.each([
  ['memory', () => MemoryStore.make()],
  ['IndexedDB', () => IdbStore.make({ name: `prune-${crypto.randomUUID()}` })],
] as const)('a Store on %s', (_, makeStore) => {
  it('lists, prunes and removes Instances, closing one that is open', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Wallet, wallet('w1', 'a', 100));
        backend.put(Wallet, wallet('w2', 'b', 5));
        const store = makeStore();
        const tab = makeTab(backend);
        const page = yield* start(tab, store);
        yield* eventually(() =>
          expect(balances(page.wallets())).toEqual({ w1: 100 }),
        );
        page.send({ _tag: 'Switched', account: 'b' });
        yield* eventually(() =>
          expect(balances(page.wallets())).toEqual({ w2: 5 }),
        );
        const kept = yield* Effect.provide(Effect.service(Store), store);
        const keys = (yield* kept.list).map(({ key }) => key).sort();
        expect(keys).toEqual(['a', 'b']);

        const pruned = yield* kept.prune([[tab.Pocket, ['b']]]);
        expect(pruned).toEqual(['pocket·a']);
        expect((yield* kept.list).map(({ key }) => key)).toEqual(['b']);

        // b is open: removing it closes it first, and the next `at` opens anew.
        const before = tab.Pocket.at('b');
        yield* kept.remove(tab.Pocket, 'b');
        expect(yield* kept.list).toEqual([]);
        expect(tab.Pocket.at('b')).not.toBe(before);
      }),
    ));
});

// Types only: what a Read needs is checked against the Actor reading it,
// and what a Replica's Strategies need against the app's Layer.
class Api extends Context.Service<
  Api,
  { readonly wallets: () => Effect.Effect<ReadonlyArray<never>> }
>()('test/Api') {}

it('types what Reads and Strategies need', () => {
  const Pocket = Replica.make('typed', {
    key: Schema.String,
    collections: {
      wallets: {
        schema: Wallet,
        sync: oldToNew({
          fetch: () => Effect.flatMap(Api, (api) => api.wallets()),
        }),
      },
    },
  });
  const Wallets = Replica.read('TypedWallets', {
    uses: [Pocket],
    args: Schema.Struct({ account: Schema.String }),
    query:
      ({ account }) =>
      (q) =>
        q.from({ w: Pocket.at(account).wallets }),
  });
  const Reads = Actor.define('Reads', {
    requires: [Pocket],
    data: { wallets: Wallets.result },
  }).build({
    data: { wallets: Wallets.follow(() => ({ account: 'a' })) },
  });
  Actor.define('Lacks', { data: { wallets: Wallets.result } }).build({
    // @ts-expect-error the Actor does not require Pocket
    data: { wallets: Wallets.follow(() => ({ account: 'a' })) },
  });
  const covered = Runtime.scoped(Reads, {
    layer: Replicas.layer([Pocket], MemoryStore.make()).pipe(
      Layer.provide(Layer.succeed(Api, { wallets: () => Effect.succeed([]) })),
    ),
  });
  const short = Runtime.scoped(Reads, {
    // @ts-expect-error Api is still needed
    layer: Replicas.layer([Pocket], MemoryStore.make()),
  });
  expect([covered, short]).toBeDefined();
});
