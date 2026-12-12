import { Effect, Layer } from 'effect';
import { ulid } from 'ulidx';
import { describe, expect, it } from 'vitest';
import { Ulid } from '../../core/index.js';
import { OnOutdated } from '../engine/index.js';
import { MemoryStore } from '../store/memory/index.js';
import {
  balances,
  Entry,
  eventually,
  faulty,
  idsOf,
  makeBackend,
  makeTab,
  run,
  start,
  statusesOf,
  wallet,
  Wallet,
} from './fixtures.js';

const visit = (
  backend: ReturnType<typeof makeBackend>,
  store: ReturnType<typeof MemoryStore.make>,
  until: (page: Effect.Success<ReturnType<typeof start>>) => void,
) =>
  Effect.scoped(
    Effect.gen(function* () {
      const page = yield* start(makeTab(backend), store);
      yield* eventually(() => until(page));
    }),
  );

describe('sync', () => {
  it('resumes from its saved cursor after a restart', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        const store = MemoryStore.make();
        const first = backend.put(Wallet, wallet('w1', 'a', 100));
        yield* visit(backend, store, (page) =>
          expect(balances(page.wallets())).toEqual({ w1: 100 }),
        );
        backend.reads.length = 0;
        backend.put(Wallet, wallet('w2', 'a', 5));
        yield* visit(backend, store, (page) =>
          expect(balances(page.wallets())).toEqual({ w1: 100, w2: 5 }),
        );
        const wallets = backend.reads.filter(
          (each) => each.entity === 'Wallet',
        );
        expect(wallets[0]?.after).toBe(first.meta._u);
      }),
    ));

  it('marks a scope synced on an empty first answer', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        const tab = makeTab(backend);
        const page = yield* start(tab, MemoryStore.make());
        page.send({ _tag: 'Picked', walletId: 'w9' });
        yield* eventually(() =>
          expect(page.entries().value).toMatchObject({
            _tag: 'Success',
            value: [],
            stale: false,
          }),
        );
      }),
    ));

  it('keeps the newer `_u`: an older Entity changes nothing, a tombstone takes the row away', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Wallet, wallet('w1', 'a', 100), { u: '0000000010' });
        backend.put(Wallet, wallet('w2', 'a', 50), { u: '0000000011' });
        const tab = makeTab(backend);
        const page = yield* start(tab, MemoryStore.make());
        yield* eventually(() =>
          expect(balances(page.wallets())).toEqual({ w1: 100, w2: 50 }),
        );
        backend.put(Wallet, wallet('w1', 'a', 1), { u: '0000000012' });
        backend.put(Wallet, wallet('w1', 'a', 999), { u: '0000000005' });
        yield* eventually(() =>
          expect(balances(page.wallets())).toEqual({ w1: 1, w2: 50 }),
        );
        yield* Effect.sleep('80 millis');
        expect(balances(page.wallets())).toEqual({ w1: 1, w2: 50 });
        backend.put(Wallet, wallet('w2', 'a', 50), {
          deleted: true,
          u: '0000000013',
        });
        yield* eventually(() =>
          expect(balances(page.wallets())).toEqual({ w1: 1 }),
        );
        expect(tab.Pocket.at('a').wallets.has('w2')).toBe(false);
      }),
    ));

  it('leaves out an Entity newer than the app knows, keeps its cursor before it, and tells the app', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        const store = MemoryStore.make();
        const first = backend.put(Wallet, wallet('w1', 'a', 100));
        let told = 0;
        const tab = makeTab(backend);
        const page = yield* start(
          tab,
          store,
          Layer.succeed(
            OnOutdated,
            Effect.sync(() => {
              told += 1;
            }),
          ),
        );
        yield* eventually(() =>
          expect(balances(page.wallets())).toEqual({ w1: 100 }),
        );
        backend.put(Wallet, wallet('w2', 'a', 1), { version: 'v9' });
        backend.put(Wallet, wallet('w3', 'a', 3));
        yield* eventually(() => expect(told).toBe(1));
        const count = () =>
          backend.reads.filter((each) => each.entity === 'Wallet').length;
        const reads = count();
        yield* Effect.sleep('80 millis');
        expect(count()).toBe(reads);
        yield* eventually(() =>
          expect(balances(page.wallets())).toEqual({ w1: 100, w3: 3 }),
        );
        backend.reads.length = 0;
        yield* Effect.scoped(
          Effect.gen(function* () {
            yield* start(makeTab(backend), store);
            yield* eventually(() =>
              expect(
                backend.reads.find((each) => each.entity === 'Wallet')?.after,
              ).toBe(first.meta._u),
            );
          }),
        );
      }),
    ));

  it('shows a failing Strategy as a Failure with the rows kept, then recovers', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        const store = MemoryStore.make();
        backend.put(Wallet, wallet('w1', 'a', 100));
        yield* visit(backend, store, (page) =>
          expect(balances(page.wallets())).toEqual({ w1: 100 }),
        );
        backend.fail('The Backend is down');
        const page = yield* start(makeTab(backend), store);
        yield* eventually(() =>
          expect(page.wallets().value).toMatchObject({
            _tag: 'Failure',
            error: { _tag: 'ReplicaFailure', message: 'The Backend is down' },
            fetching: true,
            failures: 1,
          }),
        );
        expect(balances(page.wallets())).toEqual({ w1: 100 });
        backend.fail(null);
        backend.put(Wallet, wallet('w2', 'a', 5));
        yield* eventually(
          () =>
            expect(page.wallets().value).toMatchObject({
              _tag: 'Success',
              stale: false,
            }),
          5000,
        );
        expect(balances(page.wallets())).toEqual({ w1: 100, w2: 5 });
      }),
    ));

  it('shows a Strategy that crashes as a Failure with the rows kept, then recovers', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        const store = MemoryStore.make();
        backend.put(Wallet, wallet('w1', 'a', 100));
        yield* visit(backend, store, (page) =>
          expect(balances(page.wallets())).toEqual({ w1: 100 }),
        );
        backend.crash('The Strategy broke');
        const page = yield* start(makeTab(backend), store);
        yield* eventually(() =>
          expect(page.wallets().value).toMatchObject({
            _tag: 'Failure',
            error: { _tag: 'ReplicaFailure', message: 'The Strategy broke' },
            fetching: true,
            failures: 1,
          }),
        );
        expect(balances(page.wallets())).toEqual({ w1: 100 });
        backend.crash(null);
        backend.put(Wallet, wallet('w2', 'a', 5));
        yield* eventually(
          () =>
            expect(page.wallets().value).toMatchObject({
              _tag: 'Success',
              stale: false,
            }),
          5000,
        );
        expect(balances(page.wallets())).toEqual({ w1: 100, w2: 5 });
      }),
    ));

  it('waits the first retry again once a sync went through', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        const page = yield* start(makeTab(backend), MemoryStore.make());
        const wallets = () =>
          backend.reads.filter((each) => each.entity === 'Wallet').length;
        backend.fail('The Backend is down');
        yield* eventually(() =>
          expect(page.wallets().value).toMatchObject({ _tag: 'Failure' }),
        );
        backend.fail(null);
        yield* eventually(
          () => expect(page.wallets().value).toMatchObject({ _tag: 'Success' }),
          5000,
        );
        backend.fail('The Backend is down again');
        yield* eventually(() =>
          expect(page.wallets().value).toMatchObject({
            _tag: 'Failure',
            error: { message: 'The Backend is down again' },
          }),
        );
        const failedAt = wallets();
        yield* Effect.sleep('1500 millis');
        expect(wallets()).toBeGreaterThan(failedAt);
      }),
    ));

  it('fetches only while the Gate is open', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Entry, {
          id: 'e1',
          account: 'a',
          walletId: 'w1',
          amount: 1,
          date: 1,
        });
        const tab = makeTab(backend, { gate: false });
        const page = yield* start(tab, MemoryStore.make());
        yield* Effect.sleep('80 millis');
        expect(backend.reads).toEqual([]);
        yield* tab.setGate(true);
        yield* eventually(() => expect(idsOf(page.entries())).toEqual(['e1']));
        yield* tab.setGate(false);
        yield* Effect.sleep('100 millis');
        const reads = backend.reads.length;
        yield* Effect.sleep('80 millis');
        expect(backend.reads.length).toBe(reads);
      }),
    ));

  it('tries a write again when another writer moved an item first, and shows no Failure', () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        backend.put(Wallet, wallet('w1', 'a', 100));
        const { layer, faults } = faulty(MemoryStore.make());
        faults.loseRaces = 1;
        const page = yield* start(makeTab(backend), layer);
        const wallets = statusesOf(page, 'wallets');
        const entries = statusesOf(page, 'entries');
        yield* eventually(
          () =>
            expect(page.wallets().value).toMatchObject({
              _tag: 'Success',
              stale: false,
            }),
          800,
        );
        expect(faults.loseRaces).toBe(0);
        expect(balances(page.wallets())).toEqual({ w1: 100 });
        yield* Effect.sleep('40 millis');
        expect([...wallets, ...entries]).not.toContain('Failure');
      }),
    ));

  it("writes a scope's cursor though the clock went back since the last visit", () =>
    run(
      Effect.gen(function* () {
        const backend = makeBackend();
        const store = MemoryStore.make();
        backend.put(Wallet, wallet('w1', 'a', 100));
        const ahead = Layer.succeed(Ulid, () => ulid(Date.now() + 86_400_000));
        yield* Effect.scoped(
          Effect.gen(function* () {
            const page = yield* start(makeTab(backend), store, ahead);
            yield* eventually(() =>
              expect(page.wallets().value).toMatchObject({
                _tag: 'Success',
                stale: false,
              }),
            );
          }),
        );
        backend.put(Wallet, wallet('w2', 'a', 5));
        const page = yield* start(makeTab(backend), store);
        yield* eventually(() =>
          expect(page.wallets().value).toMatchObject({
            _tag: 'Success',
            stale: false,
          }),
        );
        expect(balances(page.wallets())).toEqual({ w1: 100, w2: 5 });
      }),
    ));
});
