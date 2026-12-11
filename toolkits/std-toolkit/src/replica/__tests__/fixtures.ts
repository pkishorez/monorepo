import { eq } from '@tanstack/db';
import { Actor, Command, Runtime } from '@kestack/kabuki';
import { Deferred, Effect, Layer, Schema, SubscriptionRef } from 'effect';
import type { Duration, Scope } from 'effect';
import { vi } from 'vitest';
import type { Entity } from '../../core/index.js';
import {
  ConditionFailure,
  OperationFailure,
  StdTableService,
  type QueryRequest,
} from '../../db/std-table/shared/table-contract/index.js';
import { EntityESchema } from '../../eschema/entity-eschema/index.js';
import type { AnyEntityESchema } from '../../eschema/shared/model/index.js';
import { oldToNew } from '../shared/strategy/index.js';
import { Replica } from '../index.js';
import { Replicas } from '../engine/index.js';
import { Store } from '../shared/store/index.js';

/*
 * One small world to test Replica in: a Backend that serves wallets and
 * entries per account and counts every read, and a "tab": a Pocket Replica,
 * its Reads and a Transfer, and a Page Actor reading them through `data`.
 * Each tab makes its own Pocket, as each browser tab loads its own code, so
 * two tabs share only the Store.
 */

export const Wallet = EntityESchema.make('Wallet', 'id', {
  account: Schema.String,
  name: Schema.String,
  balance: Schema.Finite,
}).build();

export const Entry = EntityESchema.make('Entry', 'id', {
  account: Schema.String,
  walletId: Schema.String,
  amount: Schema.Finite,
  date: Schema.Finite,
}).build();

export type Wire = Entity<unknown>;

/** The Backend: every Entity it holds, in encoded form, and each read of it. */
export const makeBackend = () => {
  let clock = 0;
  const held: Wire[] = [];
  const reads: Array<{
    readonly entity: string;
    readonly key: string;
    readonly after: string | null;
    readonly wallet?: string;
  }> = [];
  /** While set, every read fails with it. */
  let failing: string | null = null;
  const nextU = () => String(++clock).padStart(10, '0');

  /** Keeps an Entity at its latest version, or at the version given. */
  const put = <S extends AnyEntityESchema>(
    schema: S,
    value: S['Type'],
    options: {
      readonly deleted?: boolean;
      readonly version?: string;
      readonly u?: string;
    } = {},
  ): Wire => {
    const encoded = Schema.encodeSync(schema.entity)({
      value,
      meta: {
        _e: schema.name,
        _v: schema.latestVersion,
        _d: options.deleted ?? false,
        _u: options.u ?? nextU(),
      },
    }) as Wire;
    const entity: Wire =
      options.version === undefined
        ? encoded
        : { ...encoded, meta: { ...encoded.meta, _v: options.version } };
    held.push(entity);
    return entity;
  };

  const fetch =
    (entity: string, wallet?: string) =>
    ({ key, after }: { readonly key: string; readonly after: Wire | null }) =>
      Effect.suspend(() => {
        reads.push({
          entity,
          key,
          after: after?.meta._u ?? null,
          ...(wallet === undefined ? {} : { wallet }),
        });
        if (failing !== null) return Effect.fail(new Error(failing));
        return Effect.succeed(
          held.filter((each) => {
            const value = each.value as {
              readonly account: string;
              readonly walletId?: string;
            };
            return (
              each.meta._e === entity &&
              value.account === key &&
              (wallet === undefined || value.walletId === wallet) &&
              (after === null || each.meta._u > after.meta._u)
            );
          }),
        );
      });

  return {
    put,
    fetch,
    reads,
    nextU,
    fail: (message: string | null) => {
      failing = message;
    },
    /** The reads of one Window. */
    readsOf: (wallet: string) => reads.filter((each) => each.wallet === wallet),
  };
};

export type Backend = ReturnType<typeof makeBackend>;

export interface TabOptions {
  /** How long an Instance or a Window runs on once nothing uses it: 50 milliseconds unless given. */
  readonly gcTime?: Duration.Input;
  /** Whether the Gate starts open. */
  readonly gate?: boolean;
  /** How often Strategies poll: 20 milliseconds unless given. */
  readonly pollEvery?: Duration.Input;
}

export const wallet = (id: string, account: string, balance: number) => ({
  id,
  account,
  name: id,
  balance,
});

export const entry = (
  id: string,
  walletId: string,
  date: number,
  account = 'a',
) => ({ id, account, walletId, amount: date, date });

/** One tab: its own Pocket, Reads, Transfer and Page. */
export const makeTab = (backend: Backend, options: TabOptions = {}) => {
  const gate = Effect.runSync(SubscriptionRef.make(options.gate ?? true));
  const pollEvery = options.pollEvery ?? '20 millis';
  let answer = Deferred.makeUnsafe<'ok' | 'refuse'>();
  Deferred.doneUnsafe(answer, Effect.succeed('ok'));
  /** The Window each read this tab made was for, or `null` for the wallets. */
  const reads: Array<string | null> = [];
  const fetch =
    (entity: string, walletId?: string) =>
    (input: { readonly key: string; readonly after: Wire | null }) =>
      Effect.andThen(
        Effect.sync(() => reads.push(walletId ?? null)),
        backend.fetch(entity, walletId)(input),
      );

  const Pocket = Replica.make('pocket', {
    key: Schema.String,
    gate: () => SubscriptionRef.changes(gate),
    gcTime: options.gcTime ?? 50,
    collections: {
      wallets: {
        schema: Wallet,
        sync: oldToNew({ fetch: fetch('Wallet'), pollEvery }),
      },
      entries: {
        schema: Entry,
        by: 'walletId',
        sync: (walletId: string) =>
          oldToNew({ fetch: fetch('Entry', walletId), pollEvery }),
      },
    },
  });

  const Wallets = Replica.read('Wallets', {
    uses: [Pocket],
    args: Schema.Struct({ account: Schema.String }),
    query:
      ({ account }) =>
      (q) =>
        q
          .from({ w: Pocket.at(account).wallets })
          .orderBy(({ w }) => w.name, 'asc'),
  });

  const WalletEntries = Replica.read('WalletEntries', {
    uses: [Pocket],
    args: Schema.Struct({ account: Schema.String, walletId: Schema.String }),
    query:
      ({ account, walletId }) =>
      (q) =>
        q
          .from({ e: Pocket.at(account).entries })
          .where(({ e }) => eq(e.walletId, walletId))
          .orderBy(({ e }) => e.date, 'desc'),
  });

  const TransferArgs = Schema.Struct({
    account: Schema.String,
    wallet: Schema.String,
    amount: Schema.Finite,
  });

  const Transfer = Replica.mutation('Transfer', {
    uses: [Pocket],
    optimistic: ({ account, wallet, amount }: typeof TransferArgs.Type) =>
      Pocket.at(account).wallets.update(wallet, (draft) => {
        draft.balance -= amount;
      }),
    run: ({ account, wallet }) =>
      Effect.gen(function* () {
        const before = Pocket.at(account).wallets.get(wallet)!;
        if ((yield* Deferred.await(answer)) === 'refuse')
          return yield* Effect.fail(new Error('The Backend refused'));
        return [
          backend.put(Wallet, {
            id: wallet,
            account,
            name: before.name,
            balance: before.balance,
          }),
        ];
      }),
  });

  const transfer = Command.make('transfer', {
    args: TransferArgs,
    run: (args) =>
      Transfer(args).pipe(
        Effect.as({ _tag: 'Transferred' as const, failed: null }),
        Effect.catch((error) =>
          Effect.succeed({
            _tag: 'Transferred' as const,
            failed: error instanceof Error ? error.message : String(error),
          }),
        ),
      ),
  });

  const Page = Actor.define('Page', {
    requires: [Pocket],
    model: {
      account: Schema.String,
      walletId: Schema.String,
      ended: Schema.Array(Schema.NullOr(Schema.String)),
    },
    message: {
      Picked: { walletId: Schema.String },
      Switched: { account: Schema.String },
      Asked: {
        account: Schema.String,
        wallet: Schema.String,
        amount: Schema.Finite,
      },
      Transferred: { failed: Schema.NullOr(Schema.String) },
    },
    data: {
      wallets: Wallets.result,
      entries: WalletEntries.result,
    },
  });

  const PageLive = Page.build({
    init: () => ({ model: { account: 'a', walletId: 'w1', ended: [] } }),
    data: {
      wallets: Wallets.follow(({ model }) => ({ account: model.account })),
      entries: WalletEntries.follow(({ model }) => ({
        account: model.account,
        walletId: model.walletId,
      })),
    },
    on: {
      Picked: ({ walletId }, { model }) => ({ model: { ...model, walletId } }),
      Switched: ({ account }, { model }) => ({ model: { ...model, account } }),
      Asked: ({ _tag, ...args }) => ({ command: transfer(args) }),
      Transferred: ({ failed }, { model }) => ({
        model: { ...model, ended: [...model.ended, failed] },
      }),
    },
  });

  return {
    reads,
    /** How many reads of one Window this tab made. */
    readsOf: (walletId: string) =>
      reads.filter((each) => each === walletId).length,
    Pocket,
    Wallets,
    WalletEntries,
    Transfer,
    PageLive,
    setGate: (open: boolean) => SubscriptionRef.set(gate, open),
    /** The next Transfer waits for the reply before the Backend answers. */
    holdAnswer: () => {
      answer = Deferred.makeUnsafe();
      return (reply: 'ok' | 'refuse') =>
        Deferred.doneUnsafe(answer, Effect.succeed(reply));
    },
  };
};

export type Tab = ReturnType<typeof makeTab>;

type DataEntry = { readonly status: string; readonly value: any };

/** Runs a tab's Page on a Store, bound by `Replicas.layer`, which `extra` is given to. */
export const start = (
  tab: Tab,
  store: Layer.Layer<Store>,
  extra: Layer.Layer<never> = Layer.empty,
) =>
  Effect.gen(function* () {
    const runtime = yield* Runtime.scoped(tab.PageLive, {
      layer: Replicas.layer([tab.Pocket], store).pipe(Layer.provide(extra)),
    });
    const data = () =>
      runtime.root.data as unknown as {
        readonly wallets: DataEntry;
        readonly entries: DataEntry;
      };
    return {
      runtime,
      wallets: () => data().wallets,
      entries: () => data().entries,
      send: (message: Parameters<typeof runtime.root.send>[0]) =>
        runtime.root.send(message),
      model: () => runtime.root.model,
    };
  });

/** The rows a data entry holds, when it holds a value. */
export const rowsOf = (entry: DataEntry | undefined) =>
  (entry?.value?.value ?? []) as ReadonlyArray<Record<string, unknown>>;

export const idsOf = (entry: DataEntry | undefined) =>
  rowsOf(entry).map((row) => row.id);

export const balances = (entry: DataEntry | undefined) =>
  Object.fromEntries(rowsOf(entry).map((row) => [row.id, row.balance]));

/** Waits until the assertion holds, as the app settles. */
export const eventually = (assertion: () => void, timeout = 3000) =>
  Effect.promise(() => vi.waitFor(assertion, { timeout, interval: 5 }));

export const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

/**
 * A Store over another that breaks when told: its next reads of a whole
 * Collection fail or wait, and its next transactions lose a race.
 */
export const faulty = (base: Layer.Layer<Store>) => {
  const faults = {
    /** How many of the next reads of a whole Collection fail. */
    failReads: 0,
    /** While set, a read of a whole Collection reads, then waits for it before answering. */
    holdReads: null as Deferred.Deferred<void> | null,
    /** Told when a held read has read. */
    readHeld: Deferred.makeUnsafe<void>(),
    /** How many of the next transactions fail as if another writer moved an item first. */
    loseRaces: 0,
  };
  const whole = (request: QueryRequest) => request.index === undefined;
  const layer = Layer.effect(
    Store,
    Effect.map(Effect.service(Store), (store) => ({
      ...store,
      open: (instance: string, table: Parameters<typeof store.open>[1]) => {
        const opened = store.open(instance, table);
        const tag = StdTableService(table.meta.logicalName);
        return {
          ...opened,
          table: Layer.effect(
            tag,
            Effect.map(Effect.service(tag), (service) => ({
              ...service,
              contract: {
                ...service.contract,
                queryItems: (request: QueryRequest) =>
                  Effect.suspend(() => {
                    if (whole(request) && faults.failReads > 0) {
                      faults.failReads -= 1;
                      return Effect.fail(
                        new OperationFailure({
                          cause: new Error('The Store could not read'),
                        }),
                      );
                    }
                    const hold = whole(request) ? faults.holdReads : null;
                    if (hold === null)
                      return service.contract.queryItems(request);
                    return Effect.tap(
                      service.contract.queryItems(request),
                      () =>
                        Effect.andThen(
                          Deferred.succeed(faults.readHeld, undefined),
                          Deferred.await(hold),
                        ),
                    );
                  }),
                transactWriteItems: (
                  items: Parameters<
                    typeof service.contract.transactWriteItems
                  >[0],
                ) =>
                  Effect.suspend(() => {
                    if (faults.loseRaces > 0) {
                      faults.loseRaces -= 1;
                      return Effect.fail(new ConditionFailure({}));
                    }
                    return service.contract.transactWriteItems(items);
                  }),
              },
            })),
          ).pipe(Layer.provide(opened.table)),
        };
      },
    })),
  ).pipe(Layer.provide(base));
  return { layer, faults };
};

/** Every status a data entry was set, in order, as the Page changes. */
export const statusesOf = (
  page: Effect.Success<ReturnType<typeof start>>,
  entry: 'wallets' | 'entries',
) => {
  const seen: string[] = [];
  page.runtime.subscribe(() => {
    const tag = (page[entry]() as { readonly value: { readonly _tag: string } })
      .value._tag;
    if (seen.at(-1) !== tag) seen.push(tag);
  });
  return seen;
};

/** The Store a Layer gives. */
export const storeOf = (store: Layer.Layer<Store>) =>
  Effect.provide(Effect.service(Store), store);
