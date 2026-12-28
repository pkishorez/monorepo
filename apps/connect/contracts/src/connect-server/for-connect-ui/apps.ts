import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';

const AppStatus = Schema.Union([
  Schema.TaggedStruct('Downloading', {}),
  Schema.TaggedStruct('Starting', {}),
  Schema.TaggedStruct('Running', { key: Schema.String }),
  Schema.TaggedStruct('Updating', { key: Schema.String }),
  Schema.TaggedStruct('Crashed', { why: Schema.String }),
  Schema.TaggedStruct('Stopped', {}),
]);

const AppSeen = Schema.Struct({
  id: Schema.String,
  serverSha256: Schema.String,
  status: AppStatus,
});

export const AppsSeen = Schema.Struct({
  apps: Schema.Array(AppSeen),
  leftBehind: Schema.Array(Schema.String),
});

export const AppsCalls = RpcGroup.make(
  Rpc.make('Watch', { success: AppsSeen, error: Refused, stream: true }),
).prefix('Apps.');

export type AppStatus = typeof AppStatus.Type;
export type AppSeen = typeof AppSeen.Type;
export type AppsSeen = typeof AppsSeen.Type;
