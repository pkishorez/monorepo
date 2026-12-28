import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';

export const AppDataCalls = RpcGroup.make(
  Rpc.make('Delete', {
    payload: { appId: Schema.String },
    error: Refused,
  }),
).prefix('AppData.');
