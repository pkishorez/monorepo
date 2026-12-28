import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz } from '@kestack/auth-toolkit';
import { AboutCall } from '../../../about/index.ts';

export const PATH = '/rpc/for-connect-ui';

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {}

const Online = Schema.TaggedStruct('Online', {
  address: Schema.String,
  key: Schema.String,
});

const Offline = Schema.TaggedStruct('Offline', { why: Schema.String });

const Stopped = Schema.TaggedStruct('Stopped', {});

const Status = Schema.Union([Online, Offline, Stopped]);

const AppState = Schema.Literals(['Running', 'Stopped']);

const AppOnComputer = Schema.Struct({ id: Schema.String, state: AppState });

export const Computer = Schema.Struct({
  computerId: Schema.String,
  name: Schema.String,
  status: Status,
  serverSha256: Schema.NullOr(Schema.String),
  problem: Schema.NullOr(Schema.String),
  lastHeardAt: Schema.String,
  apps: Schema.Array(AppOnComputer),
});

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

export const Release = Schema.Struct({
  update: Schema.NullOr(
    Schema.Struct({
      changed: Schema.Array(Schema.String),
      restarts: Schema.Array(Schema.String),
    }),
  ),
  releasedAt: Schema.optionalKey(Schema.String),
});

const OneComputer = { computerId: Schema.String };

const OneApp = { computerId: Schema.String, appId: Schema.String };

const ComputersCalls = RpcGroup.make(
  Rpc.make('Get', {
    success: Schema.Struct({ computers: Schema.Array(Computer) }),
    error: Refused,
  }).pipe(Authz.required),
  Rpc.make('Start', { payload: OneComputer, error: Refused }).pipe(
    Authz.required,
  ),
  Rpc.make('Stop', { payload: OneComputer, error: Refused }).pipe(
    Authz.required,
  ),
  Rpc.make('Remove', { payload: OneComputer, error: Refused }).pipe(
    Authz.required,
  ),
).prefix('Computers.');

const AppsCalls = RpcGroup.make(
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

const ReleaseCalls = RpcGroup.make(
  Rpc.make('Get', { success: Release, error: Refused }).pipe(Authz.required),
  Rpc.make('Update', { error: Refused }).pipe(Authz.required),
).prefix('Release.');

export const CloudServerForConnectUi = RpcGroup.make(
  AboutCall.pipe(Authz.public),
).merge(ComputersCalls, AppsCalls, ReleaseCalls);

export type App = typeof App.Type;
export type AppInfo = typeof AppInfo.Type;
export type AppOnComputer = typeof AppOnComputer.Type;
export type Apps = typeof Apps.Type;
export type Computer = typeof Computer.Type;
export type Release = typeof Release.Type;
export type Status = typeof Status.Type;
