import { Effect, Schema, Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import { oldToNew, Replica, type Wire } from '@kestack/std-toolkit/replica';
import { CurrentAccount } from '@kestack/web-platform/recipes/account-switcher';
import { Entry, PocketRpc, Wallet } from '../../apis/pocket/index.ts';

const forward = <S extends typeof Wallet | typeof Entry>(
  schema: S,
  read: (
    rpc: PocketRpc['Service'],
    account: string,
    after: Entity<S['Type']> | null,
  ) => Effect.Effect<ReadonlyArray<Entity<S['Type']>>, unknown>,
) => {
  const decode = Schema.decodeUnknownEffect(schema.entity);
  const encode = Schema.encodeEffect(schema.entity);
  return oldToNew({
    fetch: ({
      key,
      after,
    }: {
      readonly key: string;
      readonly after: Wire | null;
    }) =>
      Effect.gen(function* () {
        const rpc = yield* PocketRpc;
        const cursor =
          after === null ? null : ((yield* decode(after)) as Entity<S['Type']>);
        const page = yield* read(rpc, key, cursor);
        return yield* Effect.forEach(page, (entity) =>
          encode(entity as never),
        ) as Effect.Effect<ReadonlyArray<Wire>, unknown>;
      }),
    pollEvery: '2 seconds',
  });
};

const activeIs = ({ key }: { readonly key: string }) =>
  Stream.unwrap(
    Effect.map(CurrentAccount, ({ state }) =>
      Stream.map(
        state,
        ({ account }) =>
          account._tag === 'SignedIn' && account.active.id === key,
      ),
    ),
  );

export const Pocket = Replica.make('pocket', {
  key: Schema.String,
  gate: activeIs,
  gcTime: '8 seconds',
  collections: {
    wallets: {
      schema: Wallet,
      sync: forward(Wallet, (rpc, account, after) =>
        rpc.wallets(account, after),
      ),
    },
    entries: {
      schema: Entry,
      by: 'walletId',
      sync: (walletId: string) =>
        forward(Entry, (rpc, account, after) =>
          rpc.walletEntries(account, walletId, after),
        ),
    },
  },
});
