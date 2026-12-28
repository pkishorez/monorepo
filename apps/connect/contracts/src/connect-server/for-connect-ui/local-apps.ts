import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Refused } from './refused.ts';

const OneApp = { appId: Schema.String };

export const LocalAppsCalls = RpcGroup.make(
  Rpc.make('Reload', { payload: OneApp, error: Refused }),
  Rpc.make('Stop', { payload: OneApp, error: Refused }),
).prefix('LocalApps.');
