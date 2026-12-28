import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';

export const AppUpdate = Schema.Struct({
  restarts: Schema.Array(Schema.String),
  isUpdating: Schema.Boolean,
  problem: Schema.NullOr(Schema.String),
});

const Lines = Schema.Array(Schema.String);

const Build = Schema.Struct({
  at: Schema.Finite,
  tookMillis: Schema.Finite,
  restartMillis: Schema.NullOr(Schema.Finite),
  size: Schema.NullOr(Schema.Finite),
  hasFailed: Schema.Boolean,
});

export const LocalBuild = Schema.Struct({
  name: Schema.String,
  computer: Schema.String,
  away: Schema.NullOr(Schema.String),
  folder: Schema.String,
  buildsWith: Schema.NullOr(Schema.String),
  building: Schema.NullOr(
    Schema.Struct({ startedAt: Schema.Finite, lines: Lines }),
  ),
  problem: Schema.NullOr(Schema.Struct({ why: Schema.String, lines: Lines })),
  crash: Schema.NullOr(Schema.String),
  history: Schema.Array(Build),
});

export const AppRelease = Schema.Struct({
  update: Schema.NullOr(AppUpdate),
  releasedAt: Schema.optionalKey(Schema.String),
  local: Schema.optionalKey(LocalBuild),
  check: Schema.optionalKey(
    Schema.Struct({
      isChecking: Schema.Boolean,
      problem: Schema.NullOr(Schema.String),
    }),
  ),
});

export const ReleaseCalls = RpcGroup.make(
  Rpc.make('Watch', {
    success: AppRelease,
    error: Refused,
    stream: true,
  }),
  Rpc.make('Check', { error: Refused }),
  Rpc.make('Update', { error: Refused }),
  Rpc.make('StopBuild', { error: Refused }),
).prefix('Release.');

export type AppRelease = typeof AppRelease.Type;
export type LocalBuild = typeof LocalBuild.Type;
export type AppUpdate = typeof AppUpdate.Type;
