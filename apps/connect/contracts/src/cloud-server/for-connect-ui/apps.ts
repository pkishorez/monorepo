import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz } from '@kestack/auth-toolkit';
import { Refused } from './refused.ts';

const AppInfo = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  icon: Schema.String,
  description: Schema.String,
});

const App = Schema.Struct({
  ...AppInfo.fields,
  serverSha256: Schema.String,
  ui: Schema.Struct({ url: Schema.String, sha256: Schema.String }),
  update: Schema.optionalKey(
    Schema.Struct({ restarts: Schema.Array(Schema.String) }),
  ),
  releasedAt: Schema.optionalKey(Schema.String),
});

export const Apps = Schema.Struct({
  now: Schema.Array(App),
  afterUpdate: Schema.Array(AppInfo),
});

const OneApp = { computerId: Schema.String, appId: Schema.String };

export const AppsCalls = RpcGroup.make(
  Rpc.make('Get', { success: Apps, error: Refused }).pipe(Authz.required),
  Rpc.make('Add', { payload: OneApp, error: Refused }).pipe(Authz.required),
  Rpc.make('Update', {
    payload: { appId: Schema.String },
    error: Refused,
  }).pipe(Authz.required),
  Rpc.make('Start', { payload: OneApp, error: Refused }).pipe(Authz.required),
  Rpc.make('Stop', { payload: OneApp, error: Refused }).pipe(Authz.required),
  Rpc.make('Remove', { payload: OneApp, error: Refused }).pipe(Authz.required),
).prefix('Apps.');

export type App = typeof App.Type;
export type AppInfo = typeof AppInfo.Type;
export type Apps = typeof Apps.Type;
