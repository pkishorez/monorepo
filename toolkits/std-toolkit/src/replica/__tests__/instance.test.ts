import { createLiveQueryCollection } from '@tanstack/db';
import { Deferred, Effect, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import type { Store } from '../shared/store/index.js';
import { tableOf } from '../engine/shared/instance/table.js';
import { MemoryStore } from '../store/memory/index.js';
import {
  balances,
  entry,
  Entry,
  eventually,
  faulty,
  idsOf,
  makeBackend,
  makeTab,
  run,
  start,
  storeOf,
  wallet,
  Wallet,
  type Tab,
  type Wire,
} from './fixtures.js';

/*
 * An Instance shows what the Store holds of the scopes open in this tab:
 * a row that leaves them leaves the Collection, a deleted row never comes
 * back, and a Store that failed to read is read again.
 */

/** A `document` whose visibility a test changes, so an Instance reads its scopes again. */
const fakeDocument = Effect.acquireRelease(
  Effect.sync(() => {
    const listeners = new Set<() => void>();
    const holder = globalThis as { document?: unknown };
    const before = holder.document;
    holder.document = {
      visibilityState: 'visible',
      addEventListener: (_type: string, listener: () => void) =>
        listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) =>
        listeners.delete(listener),
    };
    return {
      before,
      shown: () => {
        for (const listener of listeners) listener();
      },
    };
  }),
  ({ before }) =>
    Effect.sync(() => {
      (globalThis as { document?: unknown }).document = before;
    }),
);

/** Writes Entities into the Store as another tab would, but no tab hears it. */
const writeUnheard = (
  tab: Tab,
  store: Layer.Layer<Store>,
  entities: ReadonlyArray<Wire>,
) =>
  Effect.gen(function* () {
    const shape = yield* storeOf(store);
    const { table, entities: surfaces } = tableOf(tab.Pocket);
    const opened = shape.open('pocket·a', table);
    yield* Effect.scoped(
      Effect.gen(function* () {
        const context = yield* Layer.build(opened.table);
        const ops = yield* Effect.forEach(entities, (entity) =>
          surfaces.entries!.tx.put(entity),
        );
        yield* table
          .transact(ops as never)
          .pipe(Effect.provideContext(context as never));
      }),
    );
    opened.close();
  });

describe('an Instance', () => {
  it('takes a row away when it moves to a Window not open here', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Entry, entry('e1', 'w1', 1));
        backend.put(Entry, entry('e2', 'w1', 2));
        const store = MemoryStore.make();
        const a = makeTab(backend);
        const pageA = yield* start(a, store);
        yield* eventually(() =>
          expect(idsOf(pageA.entries())).toEqual(['e2', 'e1']),
        );
        // Another tab reads Window w2, which this one does not.
        const pageB = yield* start(makeTab(backend), store);
        pageB.send({ _tag: 'Picked', walletId: 'w2' });
        yield* eventually(() =>
          expect(pageB.entries().value._tag).toBe('Success'),
        );
        backend.put(Entry, entry('e1', 'w2', 1));
        yield* eventually(() => expect(idsOf(pageB.entries())).toEqual(['e1']));
        yield* eventually(() => expect(idsOf(pageA.entries())).toEqual(['e2']));
        expect(a.Pocket.at('a').entries.has('e1')).toBe(false);
      }),
    ));

  it('takes a row away that the Store no longer holds in a scope, once the tab comes back into view', () =>
    run(
      Effect.gen(function* () {
        const document = yield* fakeDocument;
        const backend = makeBackend();
        backend.put(Entry, entry('e1', 'w1', 1));
        backend.put(Entry, entry('e2', 'w1', 2));
        const store = MemoryStore.make();
        const tab = makeTab(backend, { gate: false });
        // A first visit syncs the Window.
        yield* Effect.scoped(
          Effect.gen(function* () {
            const page = yield* start(makeTab(backend), store);
            yield* eventually(() =>
              expect(idsOf(page.entries())).toEqual(['e2', 'e1']),
            );
          }),
        );
        const page = yield* start(tab, store);
        yield* eventually(() =>
          expect(idsOf(page.entries())).toEqual(['e2', 'e1']),
        );
        // e1 moves to w2 in the Store, and this tab misses the broadcast.
        yield* writeUnheard(tab, store, [
          backend.put(Entry, entry('e1', 'w2', 1)),
        ]);
        expect(idsOf(page.entries())).toEqual(['e2', 'e1']);
        document.shown();
        yield* eventually(() => expect(idsOf(page.entries())).toEqual(['e2']));
      }),
    ));

  it('never shows a row another tab deleted while this tab read it from the Store', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Wallet, wallet('w1', 'a', 100));
        const base = MemoryStore.make();
        yield* Effect.scoped(
          Effect.gen(function* () {
            const page = yield* start(makeTab(backend), base);
            yield* eventually(() =>
              expect(balances(page.wallets())).toEqual({ w1: 100 }),
            );
          }),
        );
        backend.put(Wallet, wallet('w1', 'a', 100), { deleted: true });
        // This tab reads w1 from the Store, live, and waits before showing it.
        const { layer, faults } = faulty(base);
        const hold = Deferred.makeUnsafe<void>();
        faults.holdReads = hold;
        const tab = makeTab(backend, { gate: false });
        const page = yield* start(tab, layer);
        yield* Deferred.await(faults.readHeld);
        // Meanwhile another tab stores w1's tombstone.
        const other = yield* start(makeTab(backend), base);
        yield* eventually(() =>
          expect(other.wallets().value).toMatchObject({
            _tag: 'Success',
            value: [],
          }),
        );
        faults.holdReads = null;
        yield* Deferred.succeed(hold, undefined);
        yield* eventually(() =>
          expect(page.wallets().value._tag).toBe('Success'),
        );
        yield* Effect.sleep('40 millis');
        expect(balances(page.wallets())).toEqual({});
        expect(tab.Pocket.at('a').wallets.has('w1')).toBe(false);
      }),
    ));

  it('reads a scope again after the Store failed to, and the Read leaves its Failure', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Wallet, wallet('w1', 'a', 100));
        const base = MemoryStore.make();
        yield* Effect.scoped(
          Effect.gen(function* () {
            const page = yield* start(makeTab(backend), base);
            yield* eventually(() =>
              expect(balances(page.wallets())).toEqual({ w1: 100 }),
            );
          }),
        );
        const { layer, faults } = faulty(base);
        faults.failReads = 1;
        const tab = makeTab(backend, { gate: false });
        const page = yield* start(tab, layer);
        yield* eventually(() =>
          expect(page.wallets().value).toMatchObject({
            _tag: 'Failure',
            error: { message: expect.stringMatching(/could not read/) },
          }),
        );
        // Another query of the same scope reads it again, and both show it.
        const live = createLiveQueryCollection({
          query: (q) => q.from({ w: tab.Pocket.at('a').wallets }),
          startSync: true,
        });
        yield* Effect.addFinalizer(() =>
          Effect.promise(() => live.cleanup().catch(() => {})),
        );
        yield* Effect.promise(() => live.preload());
        expect(live.size).toBe(1);
        yield* eventually(() =>
          expect(page.wallets().value).toMatchObject({
            _tag: 'Success',
            stale: true,
          }),
        );
        expect(balances(page.wallets())).toEqual({ w1: 100 });
      }),
    ));

  it('refuses to open a scope once closed', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Wallet, wallet('w1', 'a', 100));
        const store = MemoryStore.make();
        const tab = makeTab(backend);
        const page = yield* start(tab, store);
        yield* eventually(() =>
          expect(balances(page.wallets())).toEqual({ w1: 100 }),
        );
        const wallets = tab.Pocket.at('a').wallets;
        yield* (yield* storeOf(store)).remove(tab.Pocket, 'a');
        const live = createLiveQueryCollection({
          query: (q) => q.from({ w: wallets }),
          startSync: true,
        });
        yield* Effect.addFinalizer(() =>
          Effect.promise(() => live.cleanup().catch(() => {})),
        );
        const loaded = yield* Effect.promise(() =>
          live.preload().then(
            () => 'loaded',
            (cause: unknown) => String(cause),
          ),
        );
        expect(loaded).toMatch(/closed/);
      }),
    ));
});
