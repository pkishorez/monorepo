import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';

export const CloudCalls = RpcGroup.make(
  Rpc.make('Check', { error: Refused }),
).prefix('Cloud.');
