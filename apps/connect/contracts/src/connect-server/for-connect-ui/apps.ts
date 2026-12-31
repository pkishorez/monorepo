import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';

const Lines = Schema.Array(Schema.String);

const Build = Schema.Struct({
  at: Schema.Finite,
  tookMillis: Schema.Finite,
  restartMillis: Schema.NullOr(Schema.Finite),
  size: Schema.NullOr(Schema.Finite),
  hasFailed: Schema.Boolean,
});

export const Builds = Schema.Struct({
  current: Schema.NullOr(
    Schema.Struct({
      serverSha256: Schema.String,
      uiSha256: Schema.String,
      builtAt: Schema.Finite,
    }),
  ),
  buildsWith: Schema.NullOr(Schema.String),
  problem: Schema.NullOr(Schema.Struct({ why: Schema.String, lines: Lines })),
  history: Schema.Array(Build),
});

export const LocalStatus = Schema.Struct({
  ...Builds.fields,
  building: Schema.NullOr(
    Schema.Struct({ startedAt: Schema.Finite, lines: Lines }),
  ),
});

export const LocalApp = Schema.Struct({
  folder: Schema.String,
  ...LocalStatus.fields,
});

const AppStatus = Schema.Union([
  Schema.TaggedStruct('Building', {}),
  Schema.TaggedStruct('NotBuilt', {}),
  Schema.TaggedStruct('Downloading', {}),
  Schema.TaggedStruct('NotDownloaded', { why: Schema.String }),
  Schema.TaggedStruct('Starting', {}),
  Schema.TaggedStruct('Running', { key: Schema.String }),
  Schema.TaggedStruct('Updating', {
    key: Schema.String,
    problem: Schema.NullOr(Schema.String),
  }),
  Schema.TaggedStruct('Crashed', { why: Schema.String }),
  Schema.TaggedStruct('Stopped', {}),
]);

const AppSeen = Schema.Struct({
  id: Schema.String,
  serverSha256: Schema.NullOr(Schema.String),
  status: AppStatus,
  local: Schema.NullOr(LocalApp),
});

export const AppsSeen = Schema.Struct({
  apps: Schema.Array(AppSeen),
  leftBehind: Schema.Array(Schema.String),
});

export const AppsCalls = RpcGroup.make(
  Rpc.make('Watch', { success: AppsSeen, error: Refused, stream: true }),
).prefix('Apps.');

export type Builds = typeof Builds.Type;
export type LocalStatus = typeof LocalStatus.Type;
export type Build = typeof Build.Type;
export type LocalApp = typeof LocalApp.Type;
export type AppStatus = typeof AppStatus.Type;
export type AppSeen = typeof AppSeen.Type;
export type AppsSeen = typeof AppsSeen.Type;
