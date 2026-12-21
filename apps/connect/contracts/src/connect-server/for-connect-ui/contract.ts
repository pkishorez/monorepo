import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { AboutCall } from '../../../about/index.ts';

export const PATH = '/rpc/for-connect-ui';

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {}

const AppStatus = Schema.Union([
  Schema.TaggedStruct('Downloading', {}),
  Schema.TaggedStruct('Starting', {}),
  Schema.TaggedStruct('Running', { key: Schema.String }),
  Schema.TaggedStruct('Updating', { to: Schema.String, key: Schema.String }),
  Schema.TaggedStruct('Crashed', { why: Schema.String }),
  Schema.TaggedStruct('Outdated', { why: Schema.String }),
]);

const AppSeen = Schema.Struct({
  id: Schema.String,
  version: Schema.String,
  status: AppStatus,
});

const AppsSeen = Schema.Struct({
  apps: Schema.Array(AppSeen),
  leftBehind: Schema.Array(Schema.String),
});

export const ConnectServerForConnectUi = RpcGroup.make(
  AboutCall,
  Rpc.make('Hello', { success: Schema.String }),
  Rpc.make('Apps', { success: AppsSeen, stream: true }),
  Rpc.make('CheckWithCloud', {}),
  Rpc.make('DeleteData', { payload: { id: Schema.String }, error: Refused }),
);

export type AppStatus = typeof AppStatus.Type;
export type AppSeen = typeof AppSeen.Type;
export type AppsSeen = typeof AppsSeen.Type;
