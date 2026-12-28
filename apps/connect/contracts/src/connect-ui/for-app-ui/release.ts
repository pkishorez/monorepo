import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';

export const AppUpdate = Schema.Struct({
  restarts: Schema.Array(Schema.String),
  isUpdating: Schema.Boolean,
  problem: Schema.NullOr(Schema.String),
});

export const AppRelease = Schema.Struct({
  update: Schema.NullOr(AppUpdate),
  releasedAt: Schema.optionalKey(Schema.String),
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
).prefix('Release.');

export type AppRelease = typeof AppRelease.Type;
export type AppUpdate = typeof AppUpdate.Type;
