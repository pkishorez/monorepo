import { Deferred, Effect, Layer, SubscriptionRef } from 'effect';
import type { Scope } from 'effect';
import { Runtime } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Loading, Router } from '@kestack/kabuki/routing';
import { QueryCache } from '@kestack/kabuki/query';
import type { Instance } from '@kestack/kabuki/types';
import {
  type Account,
  Accounts,
  AccountsState,
} from '@kestack/auth-toolkit/client';
import type { Entity } from '@kestack/std-toolkit/core';
import { Store as ReplicaStore } from '@kestack/std-toolkit/replica';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { describe, expect, it, vi } from 'vitest';
import { HelloHttp } from '../../../apis/hello-http/index.ts';
import { HelloRpc } from '../../../apis/hello-rpc/index.ts';
import {
  type Entry,
  Overdraft,
  PocketRpc,
  transferEntryIds,
  type Wallet,
} from '../../../apis/pocket/index.ts';
import { Pocket } from '../../../replicas/pocket/index.ts';
import {
  Forecasts,
  nextWalletName,
  Pages,
  router,
  syncOf,
  watchedBy,
} from '../index.ts';

/*
 * The Replica page with two signed-in Accounts, over a Pocket Worker kept
 * in memory that logs every call and which Account it was for. The Pocket
 * shown follows the active Account; picking another reads it from the
 * device without fetching it. A wallet watched opens its Window, which
 * fetches its entries alone, and stops once it has gone unwatched for its
 * GC Time.
 */

const ada: Account = {
  id: 'ada',
  email: 'ada@x.com',
  name: 'Ada',
  image: null,
};
const bob: Account = {
  id: 'bob',
  email: 'bob@x.com',
  name: 'Bob',
  image: null,
};

/** `Accounts` with Ada active and Bob signed in; a switch lands at once. */
const fakeAccounts = Effect.gen(function* () {
  const ref = yield* SubscriptionRef.make<AccountsState>(
    AccountsState.SignedIn({ active: ada, accounts: [ada, bob] }),
  );
  /** Signs `account` out, leaving Ada active. */
  const signOut = (account: string) =>
    SubscriptionRef.set(
      ref,
      AccountsState.SignedIn({
        active: ada,
        accounts: [ada, bob].filter(({ id }) => id !== account),
      }),
    );
  const layer = Layer.succeed(
    Accounts,
    Accounts.of({
      state: SubscriptionRef.changes(ref),
      current: SubscriptionRef.get(ref),
      check: SubscriptionRef.get(ref),
      signIn: () => Effect.void,
      signOut: () => Effect.void,
      signOutAll: Effect.void,
      switchTo: (id) =>
        SubscriptionRef.set(
          ref,
          AccountsState.SignedIn({
            active: id === bob.id ? bob : ada,
            accounts: [ada, bob],
          }),
        ),
    }),
  );
  return { layer, signOut };
});

type Stored = Entity<Wallet> | Entity<Entry>;

/** The Pocket Worker in memory: what each Account holds, and every call made. */
const fakeWorker = () => {
  let clock = 0;
  const held = new Map<string, Stored[]>();
  const calls: Array<{ readonly call: string; readonly account: string }> = [];
  const meta = (_e: string) => ({
    _e,
    _v: _e === 'Wallet' ? 'v1' : 'v2',
    _d: false,
    _u: String(++clock).padStart(8, '0'),
  });
  const of = (account: string) => held.get(account) ?? [];
  const put = (account: string, entity: Stored) => {
    held.set(account, [
      ...of(account).filter((each) => each.value.id !== entity.value.id),
      entity,
    ]);
    return entity;
  };
  const wallet = (account: string, id: string) =>
    of(account).find(
      (each): each is Entity<Wallet> =>
        each.meta._e === 'Wallet' && each.value.id === id,
    )!;
  const read =
    (call: string, _e: string, walletId?: string) =>
    (
      account: string,
      after: { readonly meta: { readonly _u: string } } | null,
    ) =>
      Effect.sync(() => {
        calls.push({ call, account });
        return of(account)
          .filter(
            (each) =>
              each.meta._e === _e &&
              (walletId === undefined ||
                (each.value as Entry).walletId === walletId) &&
              (after === null || each.meta._u > after.meta._u),
          )
          .sort((a, b) => a.meta._u.localeCompare(b.meta._u)) as never;
      });

  /** Seeds a wallet, as if made on another device. */
  const seed = (account: string, id: string, name: string, balance: number) =>
    put(account, {
      value: { id, userId: account, name, balance },
      meta: meta('Wallet'),
    });

  /** Seeds an entry, as if made on another device. */
  const entry = (account: string, id: string, walletId: string) =>
    put(account, {
      value: {
        id,
        userId: account,
        walletId,
        amount: 100,
        note: '',
        kind: 'deposit',
        transferId: null,
      },
      meta: meta('Entry'),
    });

  /** While set, a Post waits for it before it answers. */
  let answers: Deferred.Deferred<void> | null = null;
  const holdPosts = Effect.gen(function* () {
    const held = yield* Deferred.make<void>();
    answers = held;
    return Effect.sync(() => {
      answers = null;
    }).pipe(Effect.andThen(Deferred.succeed(held, undefined)));
  });

  const service = {
    wallets: read('Wallets', 'Wallet'),
    entries: read('Entries', 'Entry'),
    walletEntries: (
      account: string,
      walletId: string,
      after: { readonly meta: { readonly _u: string } } | null,
    ) => read(`WalletEntries ${walletId}`, 'Entry', walletId)(account, after),
    createWallet: (
      account: string,
      { id, name }: { id: string; name: string },
    ) =>
      Effect.sync(() => {
        calls.push({ call: 'CreateWallet', account });
        return { wallets: [seed(account, id, name, 0)], entries: [] };
      }),
    post: (
      account: string,
      input: { id: string; walletId: string; amount: number; note: string },
    ) =>
      Effect.gen(function* () {
        calls.push({ call: 'Post', account });
        if (answers !== null) yield* Deferred.await(answers);
        const at = wallet(account, input.walletId);
        if (at.value.balance + input.amount < 0)
          return yield* new Overdraft({
            walletId: input.walletId,
            balance: at.value.balance,
            amount: input.amount,
          });
        return {
          wallets: [
            seed(
              account,
              at.value.id,
              at.value.name,
              at.value.balance + input.amount,
            ),
          ],
          entries: [
            put(account, {
              value: {
                ...input,
                userId: account,
                kind: input.amount < 0 ? 'withdrawal' : 'deposit',
                transferId: null,
              },
              meta: meta('Entry'),
            }) as Entity<Entry>,
          ],
        };
      }),
    transfer: (
      account: string,
      input: {
        id: string;
        from: string;
        to: string;
        amount: number;
        note: string;
      },
    ) =>
      Effect.gen(function* () {
        calls.push({ call: 'Transfer', account });
        const from = wallet(account, input.from);
        const to = wallet(account, input.to);
        if (from.value.balance < input.amount)
          return yield* new Overdraft({
            walletId: input.from,
            balance: from.value.balance,
            amount: -input.amount,
          });
        const ids = transferEntryIds(input.id);
        const side = (id: string, walletId: string, amount: number) =>
          put(account, {
            value: {
              id,
              userId: account,
              walletId,
              amount,
              note: input.note,
              kind: 'transfer',
              transferId: input.id,
            },
            meta: meta('Entry'),
          }) as Entity<Entry>;
        return {
          wallets: [
            seed(
              account,
              from.value.id,
              from.value.name,
              from.value.balance - input.amount,
            ),
            seed(
              account,
              to.value.id,
              to.value.name,
              to.value.balance + input.amount,
            ),
          ] as Entity<Wallet>[],
          entries: [
            side(ids.from, input.from, -input.amount),
            side(ids.to, input.to, input.amount),
          ],
        };
      }),
  };
  return {
    seed,
    entry,
    calls,
    holdPosts,
    layer: Layer.succeed(PocketRpc, service as unknown as PocketRpc['Service']),
  };
};

const workers = Layer.mergeAll(
  Layer.succeed(HelloHttp, {} as HelloHttp['Service']),
  Layer.succeed(HelloRpc, {} as HelloRpc['Service']),
  Forecasts.layer,
);

const Root = Router.view(
  router,
  View.make(Pages.AppLive, () => null),
);
const loading = Layer.mergeAll(
  Loading.memory(
    router,
    router.loaders({
      Static: () => Effect.succeed({ at: 0 }),
      'Static.Dynamic': () => Effect.succeed({ at: 0 }),
      'Static.Dynamic.Client': () => Effect.succeed({ at: 0 }),
      Items: () => Effect.succeed({ items: [] }),
      'Items.Item': ({ id }) => Effect.succeed({ id, name: 'Item', at: 0 }),
    }),
  ),
  QueryCache.layer(),
);

const run = <A>(effect: Effect.Effect<A, never, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));
const eventually = (assertion: () => void, timeout = 3000) =>
  Effect.promise(() => vi.waitFor(assertion, { timeout, interval: 10 }));

const walk = (at: Instance): ReadonlyArray<Instance> => [
  at,
  ...Object.values(at.children).flatMap((child) =>
    ((Array.isArray(child) ? child : [child]) as Array<Instance>).flatMap(walk),
  ),
];
const all = (app: Runtime, actor: string) =>
  walk(app.snapshot.root).filter((each) => each.actor === actor);
const find = (app: Runtime, actor: string) => all(app, actor)[0];

type Read = {
  readonly status: 'initial' | 'changing' | 'ready';
  readonly value: {
    readonly _tag: string;
    readonly value?: ReadonlyArray<{
      readonly id: string;
      readonly name?: string;
      readonly balance?: number;
      readonly userId: string;
    }> | null;
  };
};

const pocket = (app: Runtime) => find(app, 'Pocket')!;
/** The Pocket's live data entries, as its View reads them. */
const data = (app: Runtime) =>
  app.at(pocket(app).address)?.data as unknown as
    | { readonly wallets: Read; readonly entries: Read }
    | undefined;
const rows = (read: Read | undefined) =>
  read?.status === 'ready' ? (read.value.value ?? []) : [];
const names = (app: Runtime) =>
  rows(data(app)?.wallets)
    .map(({ name }) => name)
    .sort();
const balances = (app: Runtime) =>
  Object.fromEntries(
    rows(data(app)?.wallets).map(({ id, balance }) => [id, balance]),
  );
/** The ids of the entries the Activity shows, while a wallet is watched. */
const shownEntries = (app: Runtime) => {
  const { model, props } = pocket(app) as unknown as {
    readonly model: Parameters<typeof watchedBy>[0];
    readonly props: { readonly account: string };
  };
  return watchedBy(model, props.account).length === 0
    ? undefined
    : rows(data(app)?.entries)
        .map(({ id }) => id)
        .sort();
};

const opened = (path = '/replica') =>
  Effect.gen(function* () {
    const worker = fakeWorker();
    worker.seed('ada', 'cash', 'Ada cash', 1000);
    worker.seed('ada', 'bank', 'Ada bank', 0);
    worker.seed('bob', 'jar', 'Bob jar', 500);
    worker.entry('ada', 'c1', 'cash');
    worker.entry('ada', 'b1', 'bank');
    const accounts = yield* fakeAccounts;
    const store = MemoryStore.make();
    const app = yield* Runtime.scoped(Root.actor, {
      input: Root.startAt(path),
      layer: Layer.mergeAll(
        loading,
        accounts.layer,
        workers,
        worker.layer,
        store,
      ),
    });
    return { app, worker, store, signOut: accounts.signOut };
  });

const switchTo = (app: Runtime, id: string) =>
  app.at(find(app, 'AccountSwitcher')!.address)?.send({
    _tag: 'SwitchTo',
    id,
  } as never);
const ask = (app: Runtime, message: object) =>
  app.at(pocket(app).address)?.send(message as never);
const show = (app: Runtime, account: string) =>
  app
    .at(find(app, 'Replica')!.address)
    ?.send({ _tag: 'Show', account } as never);
const callsFor = (
  worker: { calls: ReadonlyArray<{ account: string }> },
  account: string,
) => worker.calls.filter((each) => each.account === account).length;
const windowCalls = (worker: { calls: ReadonlyArray<{ call: string }> }) =>
  worker.calls.filter(({ call }) => call.startsWith('WalletEntries')).length;
const syncOfWallets = (app: Runtime) =>
  syncOf(
    data(app)!.wallets as never,
    (pocket(app).props as { readonly writable: boolean }).writable,
  )._tag;

/** Opens the page with Bob's Pocket kept on the device: he was active once. */
const keptBoth = Effect.gen(function* () {
  const opened_ = yield* opened();
  const { app } = opened_;
  yield* eventually(() => expect(names(app)).toEqual(['Ada bank', 'Ada cash']));
  switchTo(app, 'bob');
  yield* eventually(() => expect(names(app)).toEqual(['Bob jar']));
  switchTo(app, 'ada');
  yield* eventually(() => expect(names(app)).toEqual(['Ada bank', 'Ada cash']));
  return opened_;
});

describe('the Replica page', () => {
  it("shows the active Account's Pocket, and moves to the next Account's on a switch, never showing the last one's rows as its own", () =>
    run(
      Effect.gen(function* () {
        const { app, worker } = yield* opened();
        yield* eventually(() =>
          expect(names(app)).toEqual(['Ada bank', 'Ada cash']),
        );
        expect(syncOfWallets(app)).toBe('UpToDate');

        // Every wallets entry the Pocket has from the switch on.
        const seen: Array<{ readonly account: string; readonly read: Read }> =
          [];
        const unsubscribe = app.subscribe(() => {
          const read = data(app)?.wallets;
          const { account } = pocket(app).props as { account: string };
          if (read) seen.push({ account, read });
        });
        switchTo(app, 'bob');
        yield* eventually(() => expect(names(app)).toEqual(['Bob jar']));
        unsubscribe();
        const bobs = seen.filter(({ account }) => account === 'bob');
        expect(bobs.length).toBeGreaterThan(0);
        for (const { read } of bobs)
          for (const row of rows(read)) expect(row.userId).toBe('bob');
        expect(worker.calls).toContainEqual({
          call: 'Wallets',
          account: 'bob',
        });
      }),
    ));

  it('one-click writes name the Account, and + Wallet names the next free Wallet n', () =>
    run(
      Effect.gen(function* () {
        const { app, worker } = yield* opened();
        yield* eventually(() => expect(names(app)).toHaveLength(2));
        for (const id of ['w1', 'w2']) {
          const name = nextWalletName(names(app) as string[]);
          ask(app, { _tag: 'AddWallet', id, name });
          yield* eventually(() => expect(names(app)).toContain(name));
        }
        expect(names(app)).toEqual([
          'Ada bank',
          'Ada cash',
          'Wallet 1',
          'Wallet 2',
        ]);
        expect(nextWalletName(['Wallet 2'])).toBe('Wallet 1');

        ask(app, { _tag: 'Change', id: 'd1', wallet: 'w1', amount: 1000 });
        ask(app, {
          _tag: 'Move',
          id: 'm1',
          from: 'cash',
          to: 'bank',
          amount: 500,
        });
        yield* eventually(() =>
          expect(balances(app)).toMatchObject({
            w1: 1000,
            cash: 500,
            bank: 500,
          }),
        );
        yield* eventually(() =>
          expect(pocket(app).model).toMatchObject({ writes: [], refused: [] }),
        );
        for (const call of ['CreateWallet', 'Post', 'Transfer'])
          expect(worker.calls).toContainEqual({ call, account: 'ada' });
        expect(
          worker.calls.some(
            (each) =>
              each.account !== 'ada' &&
              each.call !== 'Wallets' &&
              !each.call.startsWith('WalletEntries'),
          ),
        ).toBe(false);
      }),
    ));

  it('taps in a row each show at once, with none waiting for the one before', () =>
    run(
      Effect.gen(function* () {
        const { app, worker } = yield* opened();
        yield* eventually(() =>
          expect(balances(app)).toEqual({ cash: 1000, bank: 0 }),
        );
        const answer = yield* worker.holdPosts;
        for (const id of ['d1', 'd2', 'd3'])
          ask(app, { _tag: 'Change', id, wallet: 'bank', amount: 1000 });
        // All three are under way, and all show before the Worker answers.
        yield* eventually(() =>
          expect(balances(app)).toMatchObject({ bank: 3000 }),
        );
        expect(pocket(app).model).toMatchObject({
          writes: [{ id: 'd1' }, { id: 'd2' }, { id: 'd3' }],
        });

        yield* answer;
        yield* eventually(() =>
          expect(pocket(app).model).toMatchObject({ writes: [], refused: [] }),
        );
        expect(balances(app)).toMatchObject({ bank: 3000 });
      }),
    ));

  it('an entry not saved yet shows as pending until the Worker keeps it', () =>
    run(
      Effect.gen(function* () {
        const { app, worker } = yield* opened();
        yield* eventually(() =>
          expect(balances(app)).toEqual({ cash: 1000, bank: 0 }),
        );
        ask(app, { _tag: 'Watch', wallet: 'bank' });
        yield* eventually(() => expect(shownEntries(app)).toEqual(['b1']));
        const answer = yield* worker.holdPosts;
        ask(app, { _tag: 'Change', id: 'p1', wallet: 'bank', amount: 1000 });
        const pending = () =>
          Object.fromEntries(
            rows(data(app)?.entries).map((row) => [
              row.id,
              (row as { readonly $hasPendingWrites?: boolean })
                .$hasPendingWrites,
            ]),
          );
        yield* eventually(() =>
          expect(pending()).toEqual({ b1: false, p1: true }),
        );
        yield* answer;
        yield* eventually(() =>
          expect(pending()).toEqual({ b1: false, p1: false }),
        );
      }),
    ));

  it('an overdraft shows at once, then rolls back with its reason beside its own wallet', () =>
    run(
      Effect.gen(function* () {
        const { app } = yield* opened();
        yield* eventually(() =>
          expect(balances(app)).toEqual({ cash: 1000, bank: 0 }),
        );
        const seen: Array<Record<string, unknown>> = [];
        const unsubscribe = app.subscribe(() => seen.push(balances(app)));
        // Two at once, on two wallets: only the bank's is refused.
        ask(app, { _tag: 'Change', id: 'o1', wallet: 'bank', amount: -500 });
        ask(app, { _tag: 'Change', id: 'o2', wallet: 'cash', amount: -500 });
        yield* eventually(() =>
          expect(pocket(app).model).toMatchObject({
            writes: [],
            refused: [
              { account: 'ada', at: 'bank', reason: 'Not enough money' },
            ],
          }),
        );
        unsubscribe();
        expect(seen.some((each) => each.bank === -500)).toBe(true);
        yield* eventually(() =>
          expect(balances(app)).toEqual({ cash: 500, bank: 0 }),
        );

        // Moving from the bank is refused beside the bank; a deposit there clears it.
        ask(app, {
          _tag: 'Move',
          id: 'o3',
          from: 'bank',
          to: 'cash',
          amount: 500,
        });
        yield* eventually(() =>
          expect(pocket(app).model).toMatchObject({
            writes: [],
            refused: [{ account: 'ada', at: 'bank' }],
          }),
        );
        ask(app, { _tag: 'Change', id: 'o4', wallet: 'bank', amount: 1000 });
        yield* eventually(() =>
          expect(pocket(app).model).toMatchObject({ writes: [], refused: [] }),
        );
        yield* eventually(() =>
          expect(balances(app)).toEqual({ cash: 500, bank: 1000 }),
        );
      }),
    ));

  it('another Account is read from the device without fetching, and kept there beside the active one', () =>
    run(
      Effect.gen(function* () {
        const { app, worker, store } = yield* keptBoth;

        show(app, 'bob');
        yield* eventually(() => expect(names(app)).toEqual(['Bob jar']));
        expect(pocket(app).props).toEqual({ account: 'bob', writable: false });
        expect(syncOfWallets(app)).toBe('Local');
        const fetched = callsFor(worker, 'bob');
        // Read-only: a write asked here is not made.
        ask(app, { _tag: 'Change', id: 'r1', wallet: 'jar', amount: 1000 });
        yield* Effect.sleep('2500 millis');
        expect(callsFor(worker, 'bob')).toBe(fetched);
        expect(pocket(app).model).toMatchObject({ writes: [] });

        show(app, 'ada');
        yield* eventually(() =>
          expect(names(app)).toEqual(['Ada bank', 'Ada cash']),
        );
        expect(pocket(app).props).toEqual({ account: 'ada', writable: true });
        yield* eventually(() => expect(syncOfWallets(app)).toBe('UpToDate'));
        const kept = yield* Effect.flatMap(
          ReplicaStore,
          (each) => each.list,
        ).pipe(Effect.provide(store), Effect.orDie);
        expect(kept.map(({ key }) => key).sort()).toEqual(['ada', 'bob']);
      }),
    ));

  it('a pick holds through a switch, and falls back to the active Account once it signs out', () =>
    run(
      Effect.gen(function* () {
        const { app, signOut } = yield* keptBoth;
        const page = () =>
          find(app, 'Replica')!.model as { picked: string | null };

        // Picking the active Account is the default.
        show(app, 'ada');
        expect(page().picked).toBeNull();

        show(app, 'bob');
        yield* eventually(() =>
          expect(pocket(app).props).toMatchObject({ account: 'bob' }),
        );
        // Bob becomes the active one: still shown, now writable.
        switchTo(app, 'bob');
        yield* eventually(() =>
          expect(pocket(app).props).toEqual({ account: 'bob', writable: true }),
        );
        expect(page().picked).toBeNull();
        // Then the shown Account follows the active one.
        switchTo(app, 'ada');
        yield* eventually(() =>
          expect(pocket(app).props).toEqual({ account: 'ada', writable: true }),
        );

        show(app, 'bob');
        yield* eventually(() =>
          expect(pocket(app).props).toMatchObject({ account: 'bob' }),
        );
        yield* signOut('bob');
        yield* eventually(() =>
          expect(pocket(app).props).toEqual({ account: 'ada', writable: true }),
        );
        yield* eventually(() =>
          expect(names(app)).toEqual(['Ada bank', 'Ada cash']),
        );
      }),
    ));

  it(
    'watching a wallet opens its Window, which fetches its entries alone; unwatched, it runs on for its GC Time, then stops, its rows kept',
    () =>
      run(
        Effect.gen(function* () {
          const { app, worker } = yield* opened();
          yield* eventually(() =>
            expect(balances(app)).toEqual({ cash: 1000, bank: 0 }),
          );
          // Nothing watched: no Activity, no entries fetched or read.
          expect(shownEntries(app)).toBeUndefined();
          expect(windowCalls(worker)).toBe(0);
          expect(Pocket.at('ada').entries.size).toBe(0);

          ask(app, { _tag: 'Watch', wallet: 'cash' });
          yield* eventually(() => expect(shownEntries(app)).toEqual(['c1']));
          expect(worker.calls).toContainEqual({
            call: 'WalletEntries cash',
            account: 'ada',
          });
          expect(worker.calls.map(({ call }) => call)).not.toContain(
            'WalletEntries bank',
          );

          // A deposit made elsewhere arrives through the running Window.
          ask(app, { _tag: 'Elsewhere', id: 'c2', wallet: 'cash' });
          yield* eventually(() =>
            expect(shownEntries(app)).toEqual(['c1', 'c2']),
          );

          // Unwatched: no Activity, but the Window runs on for a while.
          ask(app, { _tag: 'Watch', wallet: 'cash' });
          expect(shownEntries(app)).toBeUndefined();
          const unwatched = windowCalls(worker);
          yield* Effect.sleep('5 seconds');
          expect(windowCalls(worker)).toBeGreaterThan(unwatched);

          // Then it stops, and fetches no more.
          let before = -1;
          while (before !== windowCalls(worker)) {
            before = windowCalls(worker);
            yield* Effect.sleep('2500 millis');
          }
          worker.entry('ada', 'c3', 'cash');
          yield* Effect.sleep('2500 millis');
          expect(windowCalls(worker)).toBe(before);

          // Watched again, it shows what it stored, then catches up.
          ask(app, { _tag: 'Watch', wallet: 'cash' });
          yield* eventually(() =>
            expect(shownEntries(app)).toEqual(['c1', 'c2', 'c3']),
          );
        }),
      ),
    60_000,
  );

  it('watching several wallets opens one Window each, and unwatching one lets go of it alone', () =>
    run(
      Effect.gen(function* () {
        const { app, worker } = yield* opened();
        yield* eventually(() =>
          expect(balances(app)).toEqual({ cash: 1000, bank: 0 }),
        );
        ask(app, { _tag: 'Watch', wallet: 'cash' });
        ask(app, { _tag: 'Watch', wallet: 'bank' });
        yield* eventually(() =>
          expect(shownEntries(app)).toEqual(['b1', 'c1']),
        );
        for (const wallet of ['cash', 'bank'])
          expect(worker.calls).toContainEqual({
            call: `WalletEntries ${wallet}`,
            account: 'ada',
          });

        ask(app, { _tag: 'Watch', wallet: 'bank' });
        yield* eventually(() => expect(shownEntries(app)).toEqual(['c1']));
      }),
    ));
});
