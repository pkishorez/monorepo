import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { ReplicaRpc } from '@kestack/replica-toolkit/rpc';
import { PortFile } from '@kestack/rpc-toolkit/rpc/message-port';
import { AboutCall } from '../../../about/index.ts';

export const HANDSHAKE = 'connect/for-app-ui';

export const COMPUTER_GROUP = 'computerId';

export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {}

const AppServer = Schema.Struct({
  url: Schema.String,
  key: Schema.String,
});
const AppComputer = Schema.Struct({
  computerId: Schema.String,
  name: Schema.String,
  server: Schema.NullOr(AppServer),
});
const FileName = Schema.Struct({
  computerId: Schema.String,
  path: Schema.String,
});

const KeptFile = Schema.Struct({
  ...FileName.fields,
  status: Schema.TaggedUnion({
    Waiting: {},
    Downloading: { done: Schema.Finite, total: Schema.NullOr(Schema.Finite) },
    Kept: { size: Schema.Finite },
    Failed: { why: Schema.String },
  }),
});
const SafeArea = Schema.Struct({
  top: Schema.Finite,
  right: Schema.Finite,
  bottom: Schema.Finite,
  left: Schema.Finite,
});

const AppUpdate = Schema.Struct({
  restarts: Schema.Array(Schema.String),
  isUpdating: Schema.Boolean,
  problem: Schema.NullOr(Schema.String),
});

const AppRelease = Schema.Struct({
  update: Schema.NullOr(AppUpdate),
  releasedAt: Schema.optionalKey(Schema.String),
  check: Schema.optionalKey(
    Schema.Struct({
      isChecking: Schema.Boolean,
      problem: Schema.NullOr(Schema.String),
    }),
  ),
});

const Pattern = Schema.Literals([
  'light',
  'medium',
  'heavy',
  'success',
  'error',
]);

export { AppRelease, AppUpdate, KeptFile };

const Computers = RpcGroup.make(
  Rpc.make('Watch', {
    success: Schema.Struct({ computers: Schema.Array(AppComputer) }),
    error: Refused,
    stream: true,
  }),
).prefix('Computers.');

const Screen = RpcGroup.make(
  Rpc.make('Watch', {
    success: Schema.Struct({ safeArea: SafeArea }),
    error: Refused,
    stream: true,
  }),
  Rpc.make('HoldUntilBack', { error: Refused, stream: true }),
).prefix('Screen.');

const Files = RpcGroup.make(
  Rpc.make('Watch', {
    success: Schema.Struct({ files: Schema.Array(KeptFile) }),
    error: Refused,
    stream: true,
  }),
  Rpc.make('Keep', {
    payload: { ...FileName.fields, title: Schema.String },
    error: Refused,
  }),
  Rpc.make('Forget', { payload: FileName, error: Refused }),
  Rpc.make('Open', {
    payload: FileName,
    success: Schema.Struct({ file: PortFile }),
    error: Refused,
  }),
).prefix('Files.');

const Release = RpcGroup.make(
  Rpc.make('Watch', {
    success: AppRelease,
    error: Refused,
    stream: true,
  }),
  Rpc.make('Check', { error: Refused }),
  Rpc.make('Update', { error: Refused }),
).prefix('Release.');

const Haptics = RpcGroup.make(
  Rpc.make('Play', { payload: { pattern: Pattern }, error: Refused }),
).prefix('Haptics.');

export const ConnectUiForAppUi = RpcGroup.make(AboutCall).merge(
  Computers,
  Screen,
  Files,
  Release,
  Haptics,
  ReplicaRpc.group,
);

export type AppComputer = typeof AppComputer.Type;
export type AppRelease = typeof AppRelease.Type;
export type AppServer = typeof AppServer.Type;
export type AppUpdate = typeof AppUpdate.Type;
export type FileName = typeof FileName.Type;
export type KeptFile = typeof KeptFile.Type;
export type Pattern = typeof Pattern.Type;
export type SafeArea = typeof SafeArea.Type;
