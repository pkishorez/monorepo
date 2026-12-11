import { Context, Effect, Layer } from 'effect';
import { RpcClient } from 'effect/rpc';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import type { Entity } from '@kestack/std-toolkit/core';
import { PocketRpcs } from '../shared/calls/index.ts';
import type { Entry, Wallet } from '../shared/records/index.ts';

const url = import.meta.env.VITE_POCKET_URL;

const ACCOUNT_HEADER = 'pocket-account';

const EXPECT_USER_HEADER = 'expect-user';

const expectingItsAccount = (
  headers: ReadonlyArray<readonly [string, string]>,
): Array<[string, string]> => {
  const account = headers.find(([name]) => name === ACCOUNT_HEADER)?.[1];
  const kept = headers
    .filter(
      ([name]) =>
        account === undefined ||
        (name !== ACCOUNT_HEADER && name !== EXPECT_USER_HEADER),
    )
    .map(([name, value]): [string, string] => [name, value]);
  return account === undefined
    ? kept
    : [...kept, [EXPECT_USER_HEADER, account]];
};

const pinnedToItsAccount = (protocol: Layer.Layer<RpcClient.Protocol>) =>
  Layer.effect(
    RpcClient.Protocol,
    Effect.gen(function* () {
      const inner = yield* RpcClient.Protocol;
      return {
        ...inner,
        send: (clientId, request, transferables) =>
          inner.send(
            clientId,
            request._tag === 'Request'
              ? { ...request, headers: expectingItsAccount(request.headers) }
              : request,
            transferables,
          ),
      } satisfies RpcClient.Protocol['Service'];
    }),
  ).pipe(Layer.provide(protocol));

const make = Effect.map(RpcClient.make(PocketRpcs), (rpc) => {
  const as = (account: string) => ({ headers: { [ACCOUNT_HEADER]: account } });
  return {
    wallets: (account: string, after: Entity<Wallet> | null) =>
      rpc.Wallets({ '>': after }, as(account)),
    entries: (account: string, after: Entity<Entry> | null) =>
      rpc.Entries({ '>': after }, as(account)),
    walletEntries: (
      account: string,
      walletId: string,
      after: Entity<Entry> | null,
    ) => rpc.WalletEntries({ walletId, '>': after }, as(account)),
    createWallet: (
      account: string,
      input: Parameters<typeof rpc.CreateWallet>[0],
    ) => rpc.CreateWallet(input, as(account)),
    renameWallet: (
      account: string,
      input: Parameters<typeof rpc.RenameWallet>[0],
    ) => rpc.RenameWallet(input, as(account)),
    post: (account: string, input: Parameters<typeof rpc.Post>[0]) =>
      rpc.Post(input, as(account)),
    transfer: (account: string, input: Parameters<typeof rpc.Transfer>[0]) =>
      rpc.Transfer(input, as(account)),
    deleteEntry: (
      account: string,
      input: Parameters<typeof rpc.DeleteEntry>[0],
    ) => rpc.DeleteEntry(input, as(account)),
  };
});

export class PocketRpc extends Context.Service<
  PocketRpc,
  Effect.Success<typeof make>
>()('kabuki-start/PocketRpc') {
  static readonly url = url;
  static readonly layer = Layer.effect(PocketRpc, make).pipe(
    Layer.provide(pinnedToItsAccount(client(PocketRpcs, { url }))),
  );
}
