import { createLiveQueryCollection } from '@tanstack/db';
import { Data, Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import type { ReplicaStorage } from '../../../contract/index.js';
import { Replica } from '../../../index.js';
import { writes } from '../../tables/index.js';
import type { RowSync } from '../../tables/index.js';
import { ReplicaMemory } from '../../../storage/memory.js';

const { mutation } = Replica;

export const AccountGroup = Replica.root().child('account');

export const Wallet = Schema.Struct({
  id: Schema.String,
  balance: Schema.Number,
});
export type Wallet = typeof Wallet.Type;

export const Entry = Schema.Struct({
  id: Schema.String,
  walletId: Schema.String,
  amount: Schema.Number,
});
export type Entry = typeof Entry.Type;

export const Billing = Schema.Struct({ total: Schema.Number });

export const Todo = Schema.Struct({ id: Schema.String, title: Schema.String });

export const TransferError = Schema.TaggedStruct('TransferError', {
  reason: Schema.String,
});
export type TransferError = typeof TransferError.Type;

export class Refused extends Data.TaggedError('Refused')<{}> {}

export const Wallets = Replica.collection('wallets', {
  group: AccountGroup,
  schema: Wallet,
  id: 'id',
});

export const Entries = Replica.collection('entries', {
  group: AccountGroup,
  schema: Entry,
  id: 'id',
});

export const BillingSummary = Replica.single('billing', {
  group: AccountGroup,
  args: Schema.Struct({ month: Schema.String }),
  schema: Billing,
});

export const Todos = Replica.collection('todos', {
  group: AccountGroup,
  schema: Todo,
  id: 'id',
});

export interface Server {
  next: Effect.Effect<void, TransferError>;
  fee: number;
  calls: number;
}

export const makeTransfer = (server: Server) =>
  mutation('Transfer', {
    requires: { wallets: Wallets, entries: Entries, billing: BillingSummary },
    args: Schema.Struct({
      account: Schema.String,
      from: Schema.String,
      to: Schema.String,
      amount: Schema.Number,
      entryId: Schema.String,
    }),
    error: TransferError,
    optimistic: (a, { wallets, entries, billing }) => {
      const w = wallets.at({ account: a.account });
      w.update(a.from, (d) => {
        d.balance -= a.amount;
      });
      w.update(a.to, (d) => {
        d.balance += a.amount;
      });
      entries
        .at({ account: a.account })
        .insert({ id: a.entryId, walletId: a.from, amount: -a.amount });
      billing.at({ account: a.account, month: '2026-12' }).update((d) => {
        d.total += a.amount;
      });
    },
    run: (a) =>
      Effect.gen(function* () {
        server.calls += 1;
        yield* server.next;
        return {
          from: { id: a.from, balance: 100 - a.amount - server.fee },
          to: { id: a.to, balance: a.amount },
          entry: { id: a.entryId, walletId: a.from, amount: -a.amount },
          total: a.amount + server.fee,
        };
      }),
    commit: (result, a, { wallets, entries, billing }) => {
      wallets.at({ account: a.account }).upsert([result.from, result.to]);
      entries.at({ account: a.account }).upsert([result.entry]);
      billing
        .at({ account: a.account, month: '2026-12' })
        .upsert({ total: result.total });
      billing.group({ account: a.account }).refresh();
    },
  });

export const seed = Effect.gen(function* () {
  yield* Wallets.effect.upsert({ account: 'a1' }, [
    { id: 'w1', balance: 100 },
    { id: 'w2', balance: 0 },
  ]);
  const billing = yield* BillingSummary;
  yield* writes.at(billing.at({ account: 'a1', month: '2026-12' })).confirms
    .upsert!({ total: 0 });
});

export const tick = Effect.promise(
  () => new Promise<void>((resolve) => setTimeout(resolve, 1)),
);

export const eventually = (check: () => void, tries = 300) =>
  Effect.gen(function* () {
    let last: unknown;
    for (let at = 0; at < tries; at++) {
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

export const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect) as Effect.Effect<A>);

export interface Live<T> {
  readonly toArray: ReadonlyArray<T>;
  readonly subscribeChanges: (listener: () => void) => {
    readonly unsubscribe: () => void;
  };
}

export const live = <T extends object>(source: unknown) =>
  Effect.acquireRelease(
    Effect.promise(async () => {
      const query = createLiveQueryCollection({
        query: (q: any) => q.from({ row: source }),
        startSync: true,
        gcTime: 0,
      });
      await query.preload();
      return query;
    }),
    (query) => Effect.promise(() => query.cleanup()),
  ) as Effect.Effect<Live<T>, never, Scope.Scope>;

export const gate = () => {
  let open: () => void = () => {};
  const opened = new Promise<void>((resolve) => (open = resolve));
  return { open: () => open(), wait: Effect.promise(() => opened) };
};

export const appLayer = (storage: Layer.Layer<ReplicaStorage>) =>
  Layer.mergeAll(
    Wallets.layer,
    Entries.layer,
    BillingSummary.layer,
    Todos.layer,
  ).pipe(Layer.provideMerge(storage));

export const inApp = <A, E>(
  effect: Effect.Effect<A, E, any>,
  storage: Layer.Layer<ReplicaStorage> = ReplicaMemory.layer(),
) =>
  run(
    Effect.flatMap(Layer.build(appLayer(storage)), (context) =>
      Effect.provideContext(effect, context),
    ),
  );

export const views = Effect.gen(function* () {
  const wallets = yield* Wallets;
  const entries = yield* Entries;
  const billing = yield* BillingSummary;
  return {
    wallets: yield* live<Wallet & { readonly $sync: RowSync }>(
      wallets.at({ account: 'a1' }),
    ),
    entries: yield* live<Entry & { readonly $sync: RowSync }>(
      entries.at({ account: 'a1' }),
    ),
    billing: yield* live<{ readonly total: number; readonly $sync: RowSync }>(
      billing.at({ account: 'a1', month: '2026-12' }),
    ),
  };
});

export const balances = (view: Live<Wallet & { readonly $sync: RowSync }>) =>
  Object.fromEntries(
    view.toArray.map((row) => [row.id, [row.balance, row.$sync.status]]),
  );
