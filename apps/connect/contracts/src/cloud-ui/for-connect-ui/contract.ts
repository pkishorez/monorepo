import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { AboutCall } from '../../../about/index.ts';

export const HANDSHAKE = 'showConnectUi';

export const DEVICE = { storage: 'connect', group: 'account' } as const;

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {}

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

export const AccountAsk = Schema.Union([
  Schema.TaggedStruct('Add', {}),
  Schema.TaggedStruct('SwitchTo', { id: Schema.String }),
  Schema.TaggedStruct('SignOut', {}),
  Schema.TaggedStruct('SignOutAll', {}),
]);

export const CloudUiForConnectUi = RpcGroup.make(
  AboutCall,
  Rpc.make('GetSetup', {
    success: Schema.Struct({ connectServer: Schema.String }),
    error: Refused,
  }),
  Rpc.make('AskCloud', {
    payload: { body: Schema.String },
    success: Schema.String,
    error: Refused,
  }),
  Rpc.make('Accounts', { success: Accounts, error: Refused, stream: true }),
  Rpc.make('ChangeAccounts', { payload: { ask: AccountAsk }, error: Refused }),
  Rpc.make('CheckRelease', { error: Refused }),
);

export interface ConnectUi {
  readonly [HANDSHAKE]: (
    into: HTMLElement,
    port: MessagePort,
    onBroken: (error: unknown) => void,
  ) => () => void;
}

export type Account = typeof Account.Type;
export type AccountAsk = typeof AccountAsk.Type;
export type Accounts = typeof Accounts.Type;
