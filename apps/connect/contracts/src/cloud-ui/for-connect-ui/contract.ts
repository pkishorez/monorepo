import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { AboutCall } from '../../../about/index.ts';

export const HANDSHAKE = 'showConnectUi';

export const DEVICE = {
  storage: 'connect',
  group: 'account',
  filesOfApps: 'wanted-files',
} as const;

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

const ReleaseCalls = RpcGroup.make(
  Rpc.make('Get', {
    success: Schema.Struct({ serverSha256: Schema.String }),
    error: Refused,
  }),
  Rpc.make('Check', { error: Refused }),
).prefix('Release.');

const CloudCalls = RpcGroup.make(
  Rpc.make('Ask', {
    payload: { body: Schema.String },
    success: Schema.Struct({ body: Schema.String }),
    error: Refused,
  }),
).prefix('Cloud.');

const AccountsCalls = RpcGroup.make(
  Rpc.make('Watch', { success: Accounts, error: Refused, stream: true }),
  Rpc.make('Add', { error: Refused }),
  Rpc.make('SwitchTo', { payload: { id: Schema.String }, error: Refused }),
  Rpc.make('SignOut', { error: Refused }),
  Rpc.make('SignOutAll', { error: Refused }),
).prefix('Accounts.');

export const CloudUiForConnectUi = RpcGroup.make(AboutCall).merge(
  ReleaseCalls,
  CloudCalls,
  AccountsCalls,
);

export interface ConnectUi {
  readonly [HANDSHAKE]: (
    into: HTMLElement,
    port: MessagePort,
    onBroken: (error: unknown) => void,
  ) => () => void;
}

export type Account = typeof Account.Type;
export type Accounts = typeof Accounts.Type;
