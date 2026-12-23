import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz } from '@kestack/auth-toolkit';
import { AboutCall } from '../../../about/index.ts';

export const PATH = '/rpc/for-cloud-ui';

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

const AppOnComputer = Schema.Struct({
  id: Schema.String,
  state: Schema.Literals(['Running', 'Stopped']),
});

const Computer = Schema.Struct({
  computerId: Schema.String,
  name: Schema.String,
  status: Status,
  connectVersion: Schema.NullOr(Schema.String),
  launcherVersion: Schema.String,
  problem: Schema.NullOr(Schema.String),
  lastHeardAt: Schema.String,
  apps: Schema.Array(AppOnComputer),
});

const Versions = Schema.Struct({
  connect: Schema.String,
  apps: Schema.Record(Schema.String, Schema.String),
});

const App = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  icon: Schema.String,
  description: Schema.String,
});

const Releases = Schema.Struct({
  yours: Versions,
  latest: Versions,
  apps: Schema.Array(App),
});

const OneApp = Schema.Struct({ app: Schema.String });

const OneComputer = Schema.Struct({ computerId: Schema.String });

export { Computer, Releases };

export const CloudServerForCloudUi = RpcGroup.make(
  AboutCall,
  Rpc.make('Computers', { success: Schema.Array(Computer) }).pipe(
    Authz.required,
  ),
  Rpc.make('Releases', { success: Releases }).pipe(Authz.required),
  Rpc.make('AddApp', { payload: OneApp, error: Refused }).pipe(Authz.required),
  Rpc.make('RemoveApp', { payload: OneApp }).pipe(Authz.required),
  Rpc.make('SetApp', {
    payload: {
      computerId: Schema.String,
      app: Schema.String,
      state: Schema.Literals(['Running', 'Stopped', 'Removed']),
    },
    error: Refused,
  }).pipe(Authz.required),
  Rpc.make('Update').pipe(Authz.required),
  Rpc.make('UpdateApp', { payload: OneApp, error: Refused }).pipe(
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

export const appUiPath = (id: string, version: string) =>
  `/releases/apps/${id}/${version}/ui.mjs`;

export type App = typeof App.Type;
export type AppOnComputer = typeof AppOnComputer.Type;
export type Computer = typeof Computer.Type;
export type Releases = typeof Releases.Type;
export type Status = typeof Status.Type;
export type Versions = typeof Versions.Type;
