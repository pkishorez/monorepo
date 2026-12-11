import 'fake-indexeddb/auto';
import { Cause, Effect, Exit, Fiber, Layer, Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { OnOutdated } from '../engine/index.js';
import { Replica } from '../index.js';
import type { Store } from '../shared/store/index.js';
import { IdbStore } from '../store/idb/index.js';
import { MemoryStore } from '../store/memory/index.js';
import {
  balances,
  eventually,
  faulty,
  makeBackend,
  makeTab,
  run,
  start,
  wallet,
  Wallet,
  type Tab,
} from './fixtures.js';

/*
 * A Mutation: Optimistic Changes show at once, the Backend's answer is kept
 * in the Store and shown before they go, so no row flickers back; a failure
 * rolls them back.
 */

const setUpOn = (
  store: Layer.Layer<Store> = MemoryStore.make(),
  extra: Layer.Layer<never> = Layer.empty,
) =>
  Effect.gen(function* () {
    const backend = makeBackend();
    backend.put(Wallet, wallet('w1', 'a', 100));
    const tab = makeTab(backend);
    const page = yield* start(tab, store, extra);
    yield* eventually(() =>
      expect(balances(page.wallets())).toEqual({ w1: 100 }),
    );
    /** Every balance of w1 the Page was set, in order. */
    const seen: number[] = [];
    page.runtime.subscribe(() => {
      const now = balances(page.wallets()).w1 as number;
      if (seen.at(-1) !== now) seen.push(now);
    });
    /** Every balance of w1 the Collection held, change by change. */
    const held: number[] = [100];
    const wallets = tab.Pocket.at('a').wallets;
    const subscription = wallets.subscribeChanges(() => {
      const now = wallets.get('w1')?.balance as number;
      if (held.at(-1) !== now) held.push(now);
    });
    yield* Effect.addFinalizer(() =>
      Effect.sync(() => subscription.unsubscribe()),
    );
    return { backend, tab, page, seen, held };
  });

const setUp = Effect.suspend(() => setUpOn());

/** Runs a Mutation as an Effect, with the tab's Pocket. */
const bound = (tab: Tab) =>
  Effect.provideService(tab.Pocket, tab.Pocket.binding.current!);

describe('a Mutation', () => {
  it('shows its change at once and keeps what the Backend answered, never flickering back', () =>
    run(
      Effect.gen(function* () {
        const { tab, page, seen, held } = yield* setUp;
        const reply = tab.holdAnswer();
        page.send({ _tag: 'Asked', account: 'a', wallet: 'w1', amount: 30 });
        yield* eventually(() =>
          expect(balances(page.wallets())).toEqual({ w1: 70 }),
        );
        const optimistic = tab.Pocket.at('a').wallets.get('w1')!;
        expect(optimistic._meta?._u).toBe('0000000001');
        reply('ok');
        yield* eventually(() => expect(page.model().ended).toEqual([null]));
        // Confirmed: the stored row, with the Backend's meta.
        yield* eventually(() =>
          expect(tab.Pocket.at('a').wallets.get('w1')?._meta?._u).toBe(
            '0000000002',
          ),
        );
        yield* Effect.sleep('60 millis');
        expect(seen).toEqual([100, 70]);
        expect(held).toEqual([100, 70]);
        expect(balances(page.wallets())).toEqual({ w1: 70 });
      }),
    ));

  it('rolls its change back when the Backend refuses, and fails with why', () =>
    run(
      Effect.gen(function* () {
        const { tab, page, seen, held } = yield* setUp;
        const reply = tab.holdAnswer();
        page.send({ _tag: 'Asked', account: 'a', wallet: 'w1', amount: 30 });
        yield* eventually(() =>
          expect(balances(page.wallets())).toEqual({ w1: 70 }),
        );
        reply('refuse');
        yield* eventually(() =>
          expect(page.model().ended).toEqual(['The Backend refused']),
        );
        yield* eventually(() =>
          expect(balances(page.wallets())).toEqual({ w1: 100 }),
        );
        expect(seen).toEqual([100, 70, 100]);
        expect(held).toEqual([100, 70, 100]);
      }),
    ));

  it('runs as an Effect and answers what the Backend kept, which a new tab reads from the Store', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Wallet, wallet('w1', 'a', 100));
        const store = MemoryStore.make();
        const tab = makeTab(backend, { gate: false });
        const page = yield* start(tab, store);
        yield* eventually(() =>
          expect(page.wallets().value._tag).toBe('Pending'),
        );
        // Nothing fetched: the Optimistic Change has no row to change.
        const failed = yield* tab
          .Transfer({ account: 'a', wallet: 'w1', amount: 1 })
          .pipe(
            Effect.provideService(tab.Pocket, tab.Pocket.binding.current!),
            Effect.flip,
          );
        expect(failed).toMatchObject({ _tag: 'ReplicaError' });
        yield* tab.setGate(true);
        yield* eventually(() =>
          expect(balances(page.wallets())).toEqual({ w1: 100 }),
        );
        const kept = yield* tab
          .Transfer({ account: 'a', wallet: 'w1', amount: 40 })
          .pipe(Effect.provideService(tab.Pocket, tab.Pocket.binding.current!));
        expect(kept).toHaveLength(1);
        expect(balances(page.wallets())).toEqual({ w1: 60 });
        // Another tab, fetching nothing, reads it from the Store.
        const other = yield* start(makeTab(backend, { gate: false }), store);
        yield* eventually(() =>
          expect(balances(other.wallets())).toEqual({ w1: 60 }),
        );
      }),
    ));

  it('keeps an answer holding one Entity twice: the newer wins', () =>
    run(
      Effect.gen(function* () {
        const { backend, tab, page } = yield* setUp;
        const Twice = Replica.mutation('Twice', {
          uses: [tab.Pocket],
          optimistic: () =>
            tab.Pocket.at('a').wallets.update('w1', (draft) => {
              draft.balance = 85;
            }),
          run: () =>
            Effect.succeed([
              backend.put(Wallet, wallet('w1', 'a', 90)),
              backend.put(Wallet, wallet('w1', 'a', 80)),
            ]),
        });
        yield* Twice(undefined).pipe(bound(tab));
        expect(balances(page.wallets())).toEqual({ w1: 80 });
      }),
    ));

  it('leaves out an Entity newer than the app knows, tells the app, and keeps the rest', () =>
    run(
      Effect.gen(function* () {
        let told = 0;
        const { backend, tab, page } = yield* setUpOn(
          MemoryStore.make(),
          Layer.succeed(
            OnOutdated,
            Effect.sync(() => {
              told += 1;
            }),
          ),
        );
        const Newer = Replica.mutation('Newer', {
          uses: [tab.Pocket],
          optimistic: () =>
            tab.Pocket.at('a').wallets.update('w1', (draft) => {
              draft.balance = 60;
            }),
          run: () =>
            Effect.succeed([
              backend.put(Wallet, wallet('w1', 'a', 60)),
              backend.put(Wallet, wallet('w9', 'a', 1), { version: 'v9' }),
            ]),
        });
        const kept = yield* Newer(undefined).pipe(bound(tab));
        expect(kept).toHaveLength(2);
        expect(told).toBe(1);
        expect(balances(page.wallets())).toEqual({ w1: 60 });
      }),
    ));

  it('tries again when another writer moved an item first, never rolling back', () =>
    run(
      Effect.gen(function* () {
        const { layer, faults } = faulty(MemoryStore.make());
        const { tab, page } = yield* setUpOn(layer);
        // Nothing else writes while it runs.
        yield* tab.setGate(false);
        faults.loseRaces = 2;
        yield* tab
          .Transfer({ account: 'a', wallet: 'w1', amount: 40 })
          .pipe(bound(tab));
        expect(faults.loseRaces).toBe(0);
        expect(balances(page.wallets())).toEqual({ w1: 60 });
        yield* Effect.sleep('40 millis');
        expect(balances(page.wallets())).toEqual({ w1: 60 });
      }),
    ));

  it('holds the Instance it keeps its answer in until it ends, though nothing reads it', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        const tab = makeTab(backend, { gcTime: 10 });
        yield* start(tab, MemoryStore.make());
        let into: object | undefined;
        const Open = Replica.mutation('Open', {
          uses: [tab.Pocket],
          into: () => [(into = tab.Pocket.at('b'))],
          run: () =>
            Effect.as(Effect.sleep('60 millis'), [
              backend.put(Wallet, wallet('w2', 'b', 5)),
            ]),
        });
        yield* Open(undefined).pipe(bound(tab));
        expect(tab.Pocket.at('b')).toBe(into);
      }),
    ));

  it('fails plainly when its Instance closes while the Backend answers', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Wallet, wallet('w1', 'a', 100));
        const store = IdbStore.make({ name: `closed-${crypto.randomUUID()}` });
        const tab = makeTab(backend);
        const app = yield* Scope.make();
        const page = yield* start(tab, store).pipe(Scope.provide(app));
        yield* eventually(() =>
          expect(balances(page.wallets())).toEqual({ w1: 100 }),
        );
        const reply = tab.holdAnswer();
        const transfer = yield* tab
          .Transfer({ account: 'a', wallet: 'w1', amount: 30 })
          .pipe(bound(tab), Effect.exit, Effect.forkChild);
        yield* eventually(() =>
          expect(tab.Pocket.at('a').wallets.get('w1')?.balance).toBe(70),
        );
        // The app goes, and its Instances close, before the Backend answers.
        yield* Scope.close(app, Exit.void);
        reply('ok');
        const ended = yield* Fiber.join(transfer);
        expect(Exit.isFailure(ended) && Cause.hasDies(ended.cause)).toBe(false);
        expect(ended).toMatchObject({
          _tag: 'Failure',
          cause: {
            reasons: [
              {
                error: {
                  _tag: 'ReplicaError',
                  message: expect.stringMatching(/pocket·a is closed/),
                },
              },
            ],
          },
        });
      }),
    ));

  it('fails plainly when it changes a Replica it does not use', () =>
    run(
      Effect.gen(function* () {
        const { tab } = yield* setUp;
        // Never bound: `uses` names Pocket alone.
        const other = makeTab(makeBackend());
        const Stray = Replica.mutation('Stray', {
          uses: [tab.Pocket],
          optimistic: () =>
            other.Pocket.at('a').wallets.update('w1', (draft) => {
              draft.balance = 0;
            }),
          run: () => Effect.succeed([]),
        });
        const failed = yield* Stray(undefined).pipe(bound(tab), Effect.flip);
        expect(failed).toMatchObject({
          _tag: 'ReplicaError',
          message: expect.stringMatching(/Replica "pocket" is not bound.*uses/),
        });
      }),
    ));
});
