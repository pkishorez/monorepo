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
  title: Schema.String,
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

const Pattern = Schema.Literals([
  'light',
  'medium',
  'heavy',
  'success',
  'error',
]);

export { KeptFile };

export const ConnectUiForAppUi = RpcGroup.make(
  AboutCall,
  Rpc.make('Computers', {
    success: Schema.Array(AppComputer),
    error: Refused,
    stream: true,
  }),
  Rpc.make('KeptFiles', {
    success: Schema.Array(KeptFile),
    error: Refused,
    stream: true,
  }),
  Rpc.make('KeepFile', {
    payload: { ...FileName.fields, title: Schema.String },
    error: Refused,
  }),
  Rpc.make('ForgetFile', { payload: FileName, error: Refused }),
  Rpc.make('OpenKeptFile', {
    payload: FileName,
    success: PortFile,
    error: Refused,
  }),
  Rpc.make('FullScreen', { error: Refused, stream: true }),
  Rpc.make('SafeArea', { success: SafeArea, error: Refused, stream: true }),
  Rpc.make('PlayHaptic', { payload: { pattern: Pattern }, error: Refused }),
).merge(ReplicaRpc.group);

export type AppComputer = typeof AppComputer.Type;
export type AppServer = typeof AppServer.Type;
export type FileName = typeof FileName.Type;
export type KeptFile = typeof KeptFile.Type;
export type Pattern = typeof Pattern.Type;
export type SafeArea = typeof SafeArea.Type;
