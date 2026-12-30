import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';

export const ScreenCalls = RpcGroup.make(
  Rpc.make('Ready', { error: Refused }),
).prefix('Screen.');
