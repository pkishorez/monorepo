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

export const ToolsAddress = Schema.Struct({
  url: Schema.String,
  key: Schema.String,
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

const ToolsCalls = RpcGroup.make(
  Rpc.make('Offer', {
    payload: { key: Schema.String, tools: ToolsAddress },
    error: Refused,
  }),
).prefix('Tools.');

export const LauncherForConnectServer = RpcGroup.make(AboutCall).merge(
  SetupCalls,
  CloudCalls,
  ToolsCalls,
);

export type Setup = typeof Setup.Type;
export type ToolsAddress = typeof ToolsAddress.Type;
