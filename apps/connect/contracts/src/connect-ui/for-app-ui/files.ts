import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { PortFile } from '@kestack/rpc-toolkit/rpc/message-port';
import { Refused } from './refused.ts';

const FileName = Schema.Struct({
  computerId: Schema.String,
  path: Schema.String,
});

export const KeptFile = Schema.Struct({
  ...FileName.fields,
  status: Schema.TaggedUnion({
    Waiting: {},
    Downloading: { done: Schema.Finite, total: Schema.NullOr(Schema.Finite) },
    Kept: { size: Schema.Finite },
    Failed: { why: Schema.String },
  }),
});

export const FilesCalls = RpcGroup.make(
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

export type FileName = typeof FileName.Type;
export type KeptFile = typeof KeptFile.Type;
