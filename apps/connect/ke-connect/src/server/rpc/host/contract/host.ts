import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import {
  PluginHash,
  PluginName,
  PluginStatus,
} from '../../heartbeat/contract/index.js';

export const HOST_PATH = '/rpc';

export const DirectoryPlugin = Schema.Struct({
  name: PluginName,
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

export const PluginSelf = Schema.Struct({
  computer: Schema.Struct({ id: Schema.String, name: Schema.String }),
  plugin: Schema.Struct({ name: PluginName, hash: PluginHash }),
});
export type PluginSelf = typeof PluginSelf.Type;

export const HostApi = RpcGroup.make(
  Rpc.make('Self', { success: PluginSelf }),
  Rpc.make('Directory', { success: Directory, stream: true }),
);
