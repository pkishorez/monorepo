import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz } from '@kestack/auth-toolkit';
import { AboutCall } from '../../../about/index.ts';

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

const CheckIn = Schema.Struct({
  computerId: Schema.String,
  connectVersion: Schema.String,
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

const AppFile = Schema.Struct({ url: Schema.String, sha256: Schema.String });

const WantedApp = Schema.Struct({
  id: AppId,
  state: Schema.Literals(['Running', 'Stopped']),
  version: AppVersion,
  needs: Versions,
  manifest: AppFile,
  server: AppFile,
});

const Run = Schema.TaggedStruct('Run', { apps: Schema.Array(WantedApp) });

const Stop = Schema.TaggedStruct('Stop', {});

const Answer = Schema.Union([Run, Stop]);

export { AppId, AppManifest, AppVersion, WantedApp };

export const CloudServerForConnectServer = RpcGroup.make(
  AboutCall,
  Rpc.make('CheckIn', {
    payload: CheckIn,
    success: Answer,
    error: Refused,
  }).pipe(Authz.required),
);

export type AppFile = typeof AppFile.Type;
export type AppManifest = typeof AppManifest.Type;
export type CheckIn = typeof CheckIn.Type;
export type CheckInAnswer = typeof Answer.Type;
export type Status = typeof Status.Type;
export type WantedApp = typeof WantedApp.Type;
