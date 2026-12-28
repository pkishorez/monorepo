import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { AboutCall } from '../../../about/index.ts';

export const PATH = '/rpc/for-connect-server';

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {}

const Setup = Schema.Struct({
  computerId: Schema.String,
  name: Schema.String,
  token: Schema.String,
  cloud: Schema.String,
  environment: Schema.String,
  folder: Schema.String,
  userFolder: Schema.String,
  serverSha256: Schema.String,
});

const SetupCalls = RpcGroup.make(
  Rpc.make('Get', {
    payload: { key: Schema.String },
    success: Setup,
    error: Refused,
  }),
).prefix('Setup.');

const CloudCalls = RpcGroup.make(Rpc.make('Check', { error: Refused })).prefix(
  'Cloud.',
);

export const LauncherForConnectServer = RpcGroup.make(AboutCall).merge(
  SetupCalls,
  CloudCalls,
);

export type Setup = typeof Setup.Type;
