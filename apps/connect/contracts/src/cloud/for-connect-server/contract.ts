import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz } from '@kestack/auth-toolkit';
import { AboutCall } from '../../../about/index.ts';
import { AppManifest } from '../../../app-manifest/index.ts';

export const PATH = '/rpc/for-connect-server';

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
  connectVersion: Schema.String,
  status: Status,
});

const AppFile = Schema.Struct({ url: Schema.String, sha256: Schema.String });

const WantedApp = Schema.Struct({
  id: Schema.String,
  version: Schema.String,
  manifest: AppManifest,
  server: AppFile,
});

export const CloudForConnectServer = RpcGroup.make(
  AboutCall,
  Rpc.make('UpdateComputer', {
    payload: Computer,
    error: Refused,
  }).pipe(Authz.required),
  Rpc.make('WantedApps', {
    payload: { computerId: Schema.String },
    success: Schema.Array(WantedApp),
    error: Refused,
  }).pipe(Authz.required),
);

export type Computer = typeof Computer.Type;
export type Status = typeof Status.Type;
export type WantedApp = typeof WantedApp.Type;
