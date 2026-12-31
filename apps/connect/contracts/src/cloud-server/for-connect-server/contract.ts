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

const Offline = Schema.TaggedStruct('Offline', {
  why: Schema.String,
  isStarting: Schema.optionalKey(Schema.Boolean),
});

const Status = Schema.Union([Online, Offline]);

const CheckIn = Schema.Struct({
  computerId: Schema.String,
  serverSha256: Schema.String,
  status: Status,
});

const AppId = Schema.String.check(Schema.isPattern(/^[a-z][a-z0-9-]*$/));

const File = Schema.Struct({ url: Schema.String, sha256: Schema.String });

const WantedApp = Schema.Struct({
  id: AppId,
  state: Schema.Literals(['Running', 'Stopped']),
  from: Schema.TaggedUnion({
    Release: { server: File },
    Folder: { folder: Schema.String },
  }),
});

const ComputerSeen = Schema.Struct({
  computerId: Schema.String,
  name: Schema.String,
  apps: Schema.Array(AppId),
  status: Schema.TaggedUnion({
    Online: { address: Schema.String, key: Schema.String },
    Away: {},
  }),
});

const Run = Schema.TaggedStruct('Run', {
  apps: Schema.Array(WantedApp),
  computers: Schema.optionalKey(Schema.Array(ComputerSeen)),
});

const Update = Schema.TaggedStruct('Update', {});

const Stop = Schema.TaggedStruct('Stop', {});

const Answer = Schema.Union([Run, Update, Stop]);

export { AppId, ComputerSeen, WantedApp };

const Computer = RpcGroup.make(
  Rpc.make('CheckIn', {
    payload: CheckIn,
    success: Answer,
    error: Refused,
  }).pipe(Authz.required),
).prefix('Computer.');

export const CloudServerForConnectServer = RpcGroup.make(
  AboutCall.pipe(Authz.public),
).merge(Computer);

export type CheckIn = typeof CheckIn.Type;
export type CheckInAnswer = typeof Answer.Type;
export type ComputerSeen = typeof ComputerSeen.Type;
export type File = typeof File.Type;
export type Status = typeof Status.Type;
export type WantedApp = typeof WantedApp.Type;
