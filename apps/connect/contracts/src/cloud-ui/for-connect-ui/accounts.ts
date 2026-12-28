import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';

const Account = Schema.Struct({
  id: Schema.String,
  email: Schema.String,
  name: Schema.String,
  image: Schema.NullOr(Schema.String),
});

export const Accounts = Schema.Struct({
  account: Account,
  accounts: Schema.Array(Account),
  switchingTo: Schema.NullOr(Schema.String),
  problem: Schema.NullOr(Schema.String),
});

export const AccountsCalls = RpcGroup.make(
  Rpc.make('Watch', { success: Accounts, error: Refused, stream: true }),
  Rpc.make('Add', { error: Refused }),
  Rpc.make('SwitchTo', { payload: { id: Schema.String }, error: Refused }),
  Rpc.make('SignOut', { error: Refused }),
  Rpc.make('SignOutAll', { error: Refused }),
).prefix('Accounts.');

export type Account = typeof Account.Type;
export type Accounts = typeof Accounts.Type;
