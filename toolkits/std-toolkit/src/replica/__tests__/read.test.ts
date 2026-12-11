import { Actor, Runtime } from '@kestack/kabuki';
import { Duration, Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { EntityESchema } from '../../eschema/entity-eschema/index.js';
import { Replica } from '../index.js';
import { Replicas } from '../engine/index.js';
import { MemoryStore } from '../store/memory/index.js';
import {
  balances,
  entry,
  Entry,
  eventually,
  idsOf,
  makeBackend,
  makeTab,
  run,
  start,
  storeOf,
  wallet,
  Wallet,
} from './fixtures.js';

/*
 * A Read through a real Kabuki Actor's `data`: rows come from the Store on
 * demand, a Window at a time, in the query's order, and the result says
 * whether what it opened has synced and is fresh.
 */

describe('a Read through data', () => {
  it('is Pending while what it opened has never synced, then shows the rows in order', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Entry, entry('e1', 'w1', 1));
        backend.put(Entry, entry('e3', 'w1', 3));
        backend.put(Entry, entry('e2', 'w1', 2));
        backend.put(Entry, entry('x1', 'w2', 9));
        // The Gate starts shut: nothing is fetched, so nothing has synced.
        const tab = makeTab(backend, { gate: false });
        const page = yield* start(tab, MemoryStore.make());
        yield* eventually(() =>
          expect(page.entries().value).toEqual({ _tag: 'Pending' }),
        );
        yield* tab.setGate(true);
        yield* eventually(() =>
          expect(page.entries().value._tag).toBe('Success'),
        );
        // In the query's order: newest date first.
        expect(idsOf(page.entries())).toEqual(['e3', 'e2', 'e1']);
        expect(page.entries().value).toMatchObject({
          stale: false,
          fetching: false,
          placeholder: false,
        });
        // Only the Window it opened came into the Collection.
        expect(tab.Pocket.at('a').entries.size).toBe(3);
        expect(backend.readsOf('w2')).toEqual([]);
      }),
    ));

  it('shows what the Store holds at once, stale until its scope answers here', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Wallet, wallet('w1', 'a', 100));
        const store = MemoryStore.make();
        // A first visit syncs the Store and goes.
        yield* Effect.scoped(
          Effect.gen(function* () {
            const first = makeTab(backend);
            const page = yield* start(first, store);
            yield* eventually(() =>
              expect(balances(page.wallets())).toEqual({ w1: 100 }),
            );
          }),
        );
        backend.put(Wallet, wallet('w2', 'a', 5));
        // The next opens with the Gate shut: the stored rows, stale, and
        // nothing fetching them.
        const tab = makeTab(backend, { gate: false });
        const page = yield* start(tab, store);
        yield* eventually(() =>
          expect(page.wallets().value).toMatchObject({
            _tag: 'Success',
            stale: true,
            fetching: false,
          }),
        );
        expect(balances(page.wallets())).toEqual({ w1: 100 });
        yield* tab.setGate(true);
        yield* eventually(() =>
          expect(page.wallets().value).toMatchObject({
            _tag: 'Success',
            stale: false,
          }),
        );
        expect(balances(page.wallets())).toEqual({ w1: 100, w2: 5 });
      }),
    ));

  it('shares one live query between readers of the same args, and keeps unchanged rows as they were', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Wallet, wallet('w1', 'a', 100));
        backend.put(Wallet, wallet('w2', 'a', 50));
        const tab = makeTab(backend);
        const page = yield* start(tab, MemoryStore.make());
        yield* eventually(() =>
          expect(balances(page.wallets())).toEqual({ w1: 100, w2: 50 }),
        );
        const before = page.wallets().value.value as ReadonlyArray<object>;
        backend.put(Wallet, wallet('w2', 'a', 70));
        yield* eventually(() =>
          expect(balances(page.wallets())).toEqual({ w1: 100, w2: 70 }),
        );
        const after = page.wallets().value.value as ReadonlyArray<object>;
        expect(after).not.toBe(before);
        expect(after[0]).toBe(before[0]);
        expect(after[1]).not.toBe(before[1]);
      }),
    ));

  it("opens a new live query once its Replica is bound again, never the last binding's", () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Wallet, wallet('w1', 'a', 100));
        // A GC Time longer than the test: the first binding's query is still kept.
        const tab = makeTab(backend, { gcTime: '1 minute' });
        yield* Effect.scoped(
          Effect.gen(function* () {
            const page = yield* start(tab, MemoryStore.make());
            yield* eventually(() =>
              expect(balances(page.wallets())).toEqual({ w1: 100 }),
            );
          }),
        );
        backend.put(Wallet, wallet('w1', 'a', 70));
        // The same Pocket, bound again to another Store, reads anew.
        const page = yield* start(tab, MemoryStore.make());
        yield* eventually(() =>
          expect(balances(page.wallets())).toEqual({ w1: 70 }),
        );
      }),
    ));

  it('reads another Window when its args change, and the old one leaves the Collection after the GC Time', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Entry, entry('e1', 'w1', 1));
        backend.put(Entry, entry('f1', 'w2', 1));
        backend.put(Entry, entry('f2', 'w2', 2));
        const tab = makeTab(backend, { gcTime: 30 });
        const page = yield* start(tab, MemoryStore.make());
        yield* eventually(() => expect(idsOf(page.entries())).toEqual(['e1']));
        page.send({ _tag: 'Picked', walletId: 'w2' });
        yield* eventually(() =>
          expect(idsOf(page.entries())).toEqual(['f2', 'f1']),
        );
        const entries = tab.Pocket.at('a').entries;
        // The Window of w1 is let go of: its row goes from the Collection.
        yield* eventually(() => expect(entries.has('e1')).toBe(false));
        expect(entries.size).toBe(2);
        // Reopened, it loads from the Store again.
        page.send({ _tag: 'Picked', walletId: 'w1' });
        yield* eventually(() => expect(idsOf(page.entries())).toEqual(['e1']));
      }),
    ));

  it('reads an Instance anew once the Store removed it: signed out and in again, it shows what the Backend holds now', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Wallet, wallet('w1', 'a', 100));
        backend.put(Wallet, wallet('w2', 'b', 5));
        // A GC Time longer than the test: the live query of a is still kept.
        const tab = makeTab(backend, { gcTime: '1 minute' });
        const store = MemoryStore.make();
        const page = yield* start(tab, store);
        yield* eventually(() =>
          expect(balances(page.wallets())).toEqual({ w1: 100 }),
        );
        yield* (yield* storeOf(store)).remove(tab.Pocket, 'a');
        // What it read is gone with it.
        yield* eventually(() =>
          expect(page.wallets().value).toMatchObject({
            _tag: 'Failure',
            value: null,
            error: { message: expect.stringMatching(/pocket·a/) },
          }),
        );
        backend.put(Wallet, wallet('w1', 'a', 70));
        page.send({ _tag: 'Switched', account: 'b' });
        yield* eventually(() =>
          expect(balances(page.wallets())).toEqual({ w2: 5 }),
        );
        page.send({ _tag: 'Switched', account: 'a' });
        yield* eventually(() =>
          expect(balances(page.wallets())).toEqual({ w1: 70 }),
        );
        expect(page.wallets().value).toMatchObject({
          _tag: 'Success',
          stale: false,
        });
      }),
    ));

  it.each([
    ['Infinity', Duration.infinity],
    ['longer than a timer can wait', Duration.days(30)],
  ] as const)(
    'keeps a live query no one reads for a GC Time of %s',
    (_, gcTime) =>
      run(
        Effect.gen(function* () {
          const backend = makeBackend();
          backend.put(Wallet, wallet('w1', 'a', 100));
          backend.put(Wallet, wallet('w2', 'b', 5));
          const tab = makeTab(backend, { gcTime });
          const page = yield* start(tab, MemoryStore.make());
          yield* eventually(() =>
            expect(balances(page.wallets())).toEqual({ w1: 100 }),
          );
          page.send({ _tag: 'Switched', account: 'b' });
          yield* eventually(() =>
            expect(balances(page.wallets())).toEqual({ w2: 5 }),
          );
          yield* Effect.sleep('40 millis');
          // The live query over a still reads it.
          expect(tab.Pocket.at('a').wallets.subscriberCount).toBeGreaterThan(0);
        }),
      ),
  );

  it('fails plainly when its query reads a Replica it does not use', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        const tab = makeTab(backend);
        const Device = Replica.make('device', {
          collections: {
            prefs: {
              schema: EntityESchema.make('Pref', 'id', {
                value: Schema.String,
              }).build(),
            },
          },
        });
        // It reads Pocket, but `uses` names Device alone.
        const Lacking = Replica.read('Lacking', {
          uses: [Device],
          args: Schema.Struct({}),
          query: () => (q) => q.from({ w: tab.Pocket.at('a').wallets }),
        });
        const Page = Actor.define('Lacking', {
          requires: [Device],
          data: { wallets: Lacking.result },
        }).build({ data: { wallets: Lacking.follow(() => ({})) } });
        const runtime = yield* Runtime.scoped(Page, {
          layer: Replicas.layer([Device], MemoryStore.make()),
        });
        yield* eventually(() =>
          expect(
            (runtime.root.data as unknown as { wallets: { value: unknown } })
              .wallets.value,
          ).toMatchObject({
            _tag: 'Failure',
            error: {
              message: expect.stringMatching(
                /Replica "pocket" is not bound.*uses/,
              ),
            },
          }),
        );
      }),
    ));
});
