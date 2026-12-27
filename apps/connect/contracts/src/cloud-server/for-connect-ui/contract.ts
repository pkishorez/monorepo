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
  connect: Schema.NullOr(Schema.String),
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
  server: Schema.String,
  ui: Schema.Struct({ url: Schema.String, sha256: Schema.String }),
});

export const Apps = Schema.Struct({
  now: Schema.Array(App),
  afterUpdate: Schema.Array(AppInfo),
});

export const News = Schema.Struct({
  update: Schema.NullOr(
    Schema.Struct({
      changed: Schema.Array(Schema.String),
      restarts: Schema.Array(Schema.String),
    }),
  ),
});

const OneComputer = { computerId: Schema.String };

const OneApp = { computerId: Schema.String, app: Schema.String };

export const CloudServerForConnectUi = RpcGroup.make(
  AboutCall,
  Rpc.make('Computers', {
    success: Schema.Array(Computer),
    error: Refused,
  }).pipe(Authz.required),
  Rpc.make('Apps', { success: Apps, error: Refused }).pipe(Authz.required),
  Rpc.make('News', { success: News, error: Refused }).pipe(Authz.required),
  Rpc.make('Update', { error: Refused }).pipe(Authz.required),
  Rpc.make('AddApp', { payload: OneApp, error: Refused }).pipe(Authz.required),
  Rpc.make('SetApp', {
    payload: { ...OneApp, state: AppState },
    error: Refused,
  }).pipe(Authz.required),
  Rpc.make('RemoveApp', { payload: OneApp, error: Refused }).pipe(
    Authz.required,
  ),
  Rpc.make('StopComputer', { payload: OneComputer, error: Refused }).pipe(
    Authz.required,
  ),
  Rpc.make('StartComputer', { payload: OneComputer, error: Refused }).pipe(
    Authz.required,
  ),
  Rpc.make('RemoveComputer', { payload: OneComputer, error: Refused }).pipe(
    Authz.required,
  ),
);

export type App = typeof App.Type;
export type AppInfo = typeof AppInfo.Type;
export type AppOnComputer = typeof AppOnComputer.Type;
export type Apps = typeof Apps.Type;
export type Computer = typeof Computer.Type;
export type News = typeof News.Type;
export type Status = typeof Status.Type;
