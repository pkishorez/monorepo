import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz } from '@kestack/auth-toolkit';
import { AppAbout } from '../../../connect/app.ts';
import { Refused } from './refused.ts';

export const LocalAppsCalls = RpcGroup.make(
  Rpc.make('Add', {
    payload: {
      computerId: Schema.String,
      folder: Schema.String,
      app: AppAbout,
    },
    success: Schema.Struct({ appId: Schema.String }),
    error: Refused,
  }).pipe(Authz.required),
).prefix('LocalApps.');

export type { AppAbout };
