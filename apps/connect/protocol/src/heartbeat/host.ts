import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { PluginHash, PluginName } from '../shared/index.js';
import { Detail, PluginStatus, StatusKind } from './status.js';

export const HOST_PATH = '/rpc';

export const HostStatus = Schema.Union([
  Schema.TaggedStruct('Line', { text: Detail, kind: StatusKind }),
  Schema.TaggedStruct('Ready', {}),
  Schema.TaggedStruct('Failed', { why: Detail }),
  Schema.TaggedStruct('Starting', { line: Detail }),
]);
export type HostStatus = typeof HostStatus.Type;

export const DirectoryPlugin = Schema.Struct({
  plugin: PluginName,
  hash: PluginHash,
  about: Schema.String,
  mcp: Schema.Boolean,
  status: Schema.NullOr(PluginStatus),
  rpcUrl: Schema.NullOr(Schema.String),
  mcpUrl: Schema.NullOr(Schema.String),
});
export type DirectoryPlugin = typeof DirectoryPlugin.Type;

export const DirectoryComputer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  isSelf: Schema.Boolean,
  reachable: Schema.Boolean,
  lastSeen: Schema.Finite,
  url: Schema.NullOr(Schema.String),
  key: Schema.String,
  plugins: Schema.Array(DirectoryPlugin),
});
export type DirectoryComputer = typeof DirectoryComputer.Type;

export const Directory = Schema.Struct({
  computers: Schema.Array(DirectoryComputer),
});
export type Directory = typeof Directory.Type;

export class UnknownToken extends Schema.TaggedError<UnknownToken>()(
  'UnknownToken',
  {},
) {}

export const HostApi = RpcGroup.make(
  Rpc.make('SetStatus', {
    payload: { status: HostStatus },
    success: Schema.Void,
    error: UnknownToken,
  }),
  Rpc.make('Directory', {
    success: Directory,
    error: UnknownToken,
    stream: true,
  }),
);
