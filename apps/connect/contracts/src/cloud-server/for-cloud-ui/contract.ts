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

const Status = Schema.Union([Online, Offline]);

const Computer = Schema.Struct({
  computerId: Schema.String,
  name: Schema.String,
  status: Status,
});

const AppId = Schema.String.check(Schema.isPattern(/^[a-z][a-z0-9-]*$/));

const AppVersion = Schema.String.check(Schema.isPattern(/^\d+(\.\d+)*$/));

const Versions = Schema.Record(Schema.String, Schema.String);

const AppManifest = Schema.Struct({
  id: AppId,
  name: Schema.String,
  icon: Schema.String,
  description: Schema.String,
  version: AppVersion,
  needs: Versions,
  sha256: Versions,
});

const ConnectRelease = Schema.Struct({
  version: Schema.String,
  provides: Versions,
});

const CatalogApp = Schema.Struct({
  id: AppId,
  versions: Schema.Array(AppManifest),
});

const Catalog = Schema.Struct({
  connect: Schema.Array(ConnectRelease),
  apps: Schema.Array(CatalogApp),
});

const ComputerChoice = Schema.Struct({
  computerId: Schema.String,
  enabled: Schema.Boolean,
});

const ChosenApp = Schema.Struct({
  id: AppId,
  version: AppVersion,
  onNewComputers: Schema.Boolean,
  computers: Schema.Array(ComputerChoice),
});

const Chosen = Schema.Struct({
  revision: Schema.Int,
  connect: Schema.String,
  apps: Schema.Array(ChosenApp),
});

const Choice = Schema.Struct({
  basedOn: Schema.Int,
  connect: Schema.String,
  apps: Schema.Array(ChosenApp),
});

export { Catalog, Choice, Chosen };

export const CloudServerForCloudUi = RpcGroup.make(
  AboutCall,
  Rpc.make('Computers', { success: Schema.Array(Computer) }).pipe(
    Authz.required,
  ),
  Rpc.make('Catalog', { success: Catalog }).pipe(Authz.required),
  Rpc.make('Chosen', { success: Chosen }).pipe(Authz.required),
  Rpc.make('Choose', { payload: Choice, error: Refused }).pipe(Authz.required),
);

export type AppManifest = typeof AppManifest.Type;
export type Catalog = typeof Catalog.Type;
export type Choice = typeof Choice.Type;
export type Chosen = typeof Chosen.Type;
export type ChosenApp = typeof ChosenApp.Type;
export type Computer = typeof Computer.Type;
export type Status = typeof Status.Type;
