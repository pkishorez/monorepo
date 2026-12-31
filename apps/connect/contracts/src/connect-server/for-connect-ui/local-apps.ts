import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { AppAbout } from '../../../connect/app.ts';
import { FoundFolder } from './folders.ts';
import { Refused } from './refused.ts';

const OneApp = { appId: Schema.String };

export const LocalAppsCalls = RpcGroup.make(
  Rpc.make('Get', {
    success: Schema.Struct({ made: Schema.Array(FoundFolder) }),
    error: Refused,
  }),
  Rpc.make('Create', {
    payload: { app: AppAbout },
    success: Schema.Struct({ folder: Schema.String }),
    error: Refused,
  }),
  Rpc.make('Reload', { payload: OneApp, error: Refused }),
  Rpc.make('Stop', { payload: OneApp, error: Refused }),
).prefix('LocalApps.');

export type { AppAbout };
