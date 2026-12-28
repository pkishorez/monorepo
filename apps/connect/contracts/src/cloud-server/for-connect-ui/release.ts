import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz } from '@kestack/auth-toolkit';
import { Refused } from './refused.ts';

export const Release = Schema.Struct({
  update: Schema.NullOr(
    Schema.Struct({
      changed: Schema.Array(Schema.String),
      restarts: Schema.Array(Schema.String),
    }),
  ),
  releasedAt: Schema.optionalKey(Schema.String),
});

export const ReleaseCalls = RpcGroup.make(
  Rpc.make('Get', { success: Release, error: Refused }).pipe(Authz.required),
  Rpc.make('Update', { error: Refused }).pipe(Authz.required),
).prefix('Release.');

export type Release = typeof Release.Type;
