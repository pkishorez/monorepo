import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';

export const CloudCalls = RpcGroup.make(
  Rpc.make('Ask', {
    payload: { body: Schema.String },
    success: Schema.Struct({ body: Schema.String }),
    error: Refused,
  }),
).prefix('Cloud.');
