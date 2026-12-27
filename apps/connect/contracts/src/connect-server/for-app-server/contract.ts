import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { AboutCall } from '../../../about/index.ts';

export const PATH = '/rpc/for-app-server';

export const TOOLS_PATH = '/mcp';

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {}

const Setup = Schema.Struct({
  port: Schema.Finite,
  key: Schema.String,
  dataFolder: Schema.String,
});

const SetupCalls = RpcGroup.make(
  Rpc.make('Watch', {
    payload: { pass: Schema.String },
    success: Setup,
    error: Refused,
    stream: true,
  }),
).prefix('Setup.');

const CrashCalls = RpcGroup.make(
  Rpc.make('Report', {
    payload: { pass: Schema.String, why: Schema.String },
    error: Refused,
  }),
).prefix('Crash.');

export const ConnectServerForAppServer = RpcGroup.make(AboutCall).merge(
  SetupCalls,
  CrashCalls,
);

export type Setup = typeof Setup.Type;
