import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz } from '@kestack/auth-toolkit';
import { Entry, Wallet } from '../records/index.ts';

export const PAGE_SIZE = 100;

export class Overdraft extends Schema.TaggedError<Overdraft>()('Overdraft', {
  walletId: Schema.String,
  balance: Schema.Int,
  amount: Schema.Int,
}) {}

export class NotFound extends Schema.TaggedError<NotFound>()('NotFound', {
  kind: Schema.Literals(['wallet', 'entry']),
  id: Schema.String,
}) {}

export class Invalid extends Schema.TaggedError<Invalid>()('Invalid', {
  reason: Schema.String,
}) {}

export const Changes = Schema.Struct({
  wallets: Schema.Array(Wallet.entity),
  entries: Schema.Array(Entry.entity),
});

const Id = Schema.NonEmptyString;
const Name = Schema.NonEmptyString;
const Cents = Schema.Int;
const WriteErrors = Schema.Union([Overdraft, NotFound, Invalid]);

export const PocketRpcs = Authz.required(
  RpcGroup.make(
    Rpc.make('Wallets', {
      payload: Schema.Struct({ '>': Schema.NullOr(Wallet.entity) }),
      success: Schema.Array(Wallet.entity),
    }),
    Rpc.make('Entries', {
      payload: Schema.Struct({ '>': Schema.NullOr(Entry.entity) }),
      success: Schema.Array(Entry.entity),
    }),
    Rpc.make('WalletEntries', {
      payload: Schema.Struct({
        walletId: Schema.String,
        '>': Schema.NullOr(Entry.entity),
      }),
      success: Schema.Array(Entry.entity),
    }),
    Rpc.make('CreateWallet', {
      payload: Schema.Struct({ id: Id, name: Name }),
      success: Changes,
      error: WriteErrors,
    }),
    Rpc.make('RenameWallet', {
      payload: Schema.Struct({ id: Id, name: Name }),
      success: Changes,
      error: WriteErrors,
    }),
    Rpc.make('Post', {
      payload: Schema.Struct({
        id: Id,
        walletId: Id,
        amount: Cents,
        note: Schema.String,
      }),
      success: Changes,
      error: WriteErrors,
    }),
    Rpc.make('Transfer', {
      payload: Schema.Struct({
        id: Id,
        from: Id,
        to: Id,
        amount: Cents,
        note: Schema.String,
      }),
      success: Changes,
      error: WriteErrors,
    }),
    Rpc.make('DeleteEntry', {
      payload: Schema.Struct({ id: Id }),
      success: Changes,
      error: WriteErrors,
    }),
  ),
);
