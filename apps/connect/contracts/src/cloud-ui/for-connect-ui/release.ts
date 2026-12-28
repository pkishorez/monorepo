import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';

export const ReleaseCalls = RpcGroup.make(
  Rpc.make('Get', {
    success: Schema.Struct({ serverSha256: Schema.String }),
    error: Refused,
  }),
  Rpc.make('Check', { error: Refused }),
).prefix('Release.');
