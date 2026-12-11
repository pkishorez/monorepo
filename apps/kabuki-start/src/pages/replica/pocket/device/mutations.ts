import { Effect, Schema } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import { Replica, type Wire } from '@kestack/std-toolkit/replica';
import {
  Entry,
  PocketRpc,
  transferEntryIds,
  Wallet,
} from '../../../../apis/index.ts';
import { Pocket } from './pocket.ts';

type Changes = {
  readonly wallets: ReadonlyArray<Entity<Wallet>>;
  readonly entries: ReadonlyArray<Entity<Entry>>;
};

const encodeWallet = Schema.encodeEffect(Wallet.entity);
const encodeEntry = Schema.encodeEffect(Entry.entity);

const kept = <E>(
  write: (rpc: PocketRpc['Service']) => Effect.Effect<Changes, E>,
) =>
  Effect.gen(function* () {
    const { wallets, entries } = yield* write(yield* PocketRpc);
    const encoded = [
      ...(yield* Effect.forEach(wallets, (wallet) => encodeWallet(wallet))),
      ...(yield* Effect.forEach(entries, (entry) => encodeEntry(entry))),
    ];
    return encoded as ReadonlyArray<Wire>;
  });

const into = ({ account }: { readonly account: string }) => [
  Pocket.at(account),
];

export const CreateWallet = Replica.mutation('CreateWallet', {
  uses: [Pocket],
  optimistic: ({
    account,
    id,
    name,
  }: {
    readonly account: string;
    readonly id: string;
    readonly name: string;
  }) =>
    Pocket.at(account).wallets.insert({
      id,
      userId: account,
      name,
      balance: 0,
    }),
  run: ({ account, id, name }) =>
    kept((rpc) => rpc.createWallet(account, { id, name })),
  into,
});

export const Post = Replica.mutation('Post', {
  uses: [Pocket],
  optimistic: ({
    account,
    ...input
  }: {
    readonly account: string;
    readonly id: string;
    readonly walletId: string;
    readonly amount: number;
    readonly note: string;
  }) => {
    const { wallets, entries } = Pocket.at(account);
    wallets.update(input.walletId, (draft) => {
      draft.balance += input.amount;
    });
    entries.insert({
      ...input,
      userId: account,
      kind: input.amount < 0 ? 'withdrawal' : 'deposit',
      transferId: null,
    });
  },
  run: ({ account, ...input }) => kept((rpc) => rpc.post(account, input)),
  into,
});

export const Transfer = Replica.mutation('Transfer', {
  uses: [Pocket],
  optimistic: ({
    account,
    ...input
  }: {
    readonly account: string;
    readonly id: string;
    readonly from: string;
    readonly to: string;
    readonly amount: number;
    readonly note: string;
  }) => {
    const { wallets, entries } = Pocket.at(account);
    const ids = transferEntryIds(input.id);
    const side = (id: string, walletId: string, amount: number) => ({
      id,
      userId: account,
      walletId,
      amount,
      note: input.note,
      kind: 'transfer' as const,
      transferId: input.id,
    });
    wallets.update(input.from, (draft) => {
      draft.balance -= input.amount;
    });
    wallets.update(input.to, (draft) => {
      draft.balance += input.amount;
    });
    entries.insert(side(ids.from, input.from, -input.amount));
    entries.insert(side(ids.to, input.to, input.amount));
  },
  run: ({ account, ...input }) => kept((rpc) => rpc.transfer(account, input)),
  into,
});

export const DeleteEntry = Replica.mutation('DeleteEntry', {
  uses: [Pocket],
  optimistic: ({
    account,
    id,
  }: {
    readonly account: string;
    readonly id: string;
  }) => {
    const { wallets, entries } = Pocket.at(account);
    const entry = entries.get(id);
    const sides =
      entry === undefined || entry.transferId === null
        ? [entry]
        : Object.values(transferEntryIds(entry.transferId)).map((side) =>
            entries.get(side),
          );
    for (const side of sides) {
      if (side === undefined) continue;
      wallets.update(side.walletId, (draft) => {
        draft.balance -= side.amount;
      });
      entries.delete(side.id);
    }
  },
  run: ({ account, id }) => kept((rpc) => rpc.deleteEntry(account, { id })),
  into,
});
