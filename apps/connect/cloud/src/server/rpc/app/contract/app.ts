import { Schema, Struct } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz, type Guarded } from '@kestack/auth-toolkit';
import { ESchema } from '@kestack/std-toolkit/eschema';
import { Address, Runner } from '@kestack/connect/heartbeat';
import {
  PluginHash,
  PluginName,
  PluginStatus,
  PluginUses,
} from '@kestack/connect-plugin';

export const APP_PATH = '/rpc/app';

export const DISPLAY_NAME_MAX = 64;

const DEFAULT = 'default';

const OldStatuses = Schema.Record(
  Schema.String,
  Schema.Struct({
    state: Schema.Literals(['Downloading', 'Starting', 'Ready', 'Failed']),
    detail: Schema.NullOr(Schema.String.check(Schema.isMaxLength(2000))),
  }),
);

const ComputerInstance = Schema.Struct({
  plugin: Schema.String,
  name: Schema.String,
  runner: Runner,
  running: Schema.Boolean,
  hash: PluginHash,
  status: Schema.NullOr(PluginStatus),
});

export const ComputerPlugin = Schema.Struct({
  plugin: Schema.String,
  runner: Runner,
  running: Schema.Boolean,
  hash: PluginHash,
  status: Schema.NullOr(PluginStatus),
});
export type ComputerPlugin = typeof ComputerPlugin.Type;

const ComputerLocal = Schema.Struct({
  name: PluginName,
  title: Schema.String,
  about: Schema.String,
  hash: PluginHash,
});

export const Connection = ESchema.make('Connection', {
  id: Schema.String,
  name: Schema.String,
  displayName: Schema.NullOr(Schema.String),
  version: Schema.String,
  url: Schema.NullOr(Address),
  key: Schema.String,
  lastSeen: Schema.Finite,
  outdated: Schema.Boolean,
  plugins: Schema.Record(Schema.String, PluginHash),
})
  .evolve('v2', { statuses: OldStatuses }, (v1) => ({
    ...v1,
    statuses: {},
  }))
  .evolve(
    'v3',
    {
      plugins: null,
      statuses: null,
      instances: Schema.Array(ComputerInstance),
    },
    (v2) => ({
      ...Struct.omit(v2, ['plugins', 'statuses']),
      instances: Object.entries(v2.plugins).map(([plugin, hash]) => ({
        plugin,
        name: DEFAULT,
        runner: 'process' as const,
        running: true,
        hash,
        status: null,
      })),
    }),
  )
  .evolve('v4', { trusted: Schema.Array(PluginName) }, (v3) => ({
    ...v3,
    trusted: [],
  }))
  .evolve('v5', { locals: Schema.Array(ComputerLocal) }, (v4) => ({
    ...v4,
    locals: [],
  }))
  .evolve('v6', { trusted: null, locals: null }, (v5) =>
    Struct.omit(v5, ['trusted', 'locals']),
  )
  .evolve(
    'v7',
    { instances: null, plugins: Schema.Array(ComputerPlugin) },
    (v6) => ({
      ...Struct.omit(v6, ['instances']),
      plugins: v6.instances
        .filter(({ name }) => name === DEFAULT)
        .map(({ plugin, runner, running, hash, status }) => ({
          plugin,
          runner,
          running,
          hash,
          status,
        })),
    }),
  )
  .build();
export type Connection = typeof Connection.Type;

export const CollectionPlugin = ESchema.make('CatalogPlugin', {
  name: PluginName,
  enabledByDefault: Schema.Boolean,
  hash: PluginHash,
  minConnect: Schema.String,
  about: Schema.String,
  mcp: Schema.Boolean,
})
  .evolve('v2', { title: Schema.String, uses: PluginUses }, (v1) => ({
    ...v1,
    title: v1.name,
    uses: [],
  }))
  .evolve('v3', { line: Schema.String }, (v2) => ({ ...v2, line: '' }))
  .evolve(
    'v4',
    { minConnect: null, minCli: Schema.String },
    ({ minConnect, ...v3 }) => ({ ...v3, minCli: minConnect }),
  )
  .evolve('v5', { owner: Schema.NullOr(Schema.String) }, (v4) => ({
    ...v4,
    owner: null,
  }))
  .build();
export type CollectionPlugin = typeof CollectionPlugin.Type;

export const OwnPlugin = Schema.Struct({
  name: PluginName,
  title: Schema.String,
  about: Schema.String,
  hash: PluginHash,
  owner: Schema.String,
  uploadedAt: Schema.Finite,
});
export type OwnPlugin = typeof OwnPlugin.Type;

export const Uploaded = Schema.Struct({
  name: PluginName,
  hash: PluginHash,
  owner: Schema.String,
});
export type Uploaded = typeof Uploaded.Type;

export class UploadRefused extends Schema.TaggedError<UploadRefused>()(
  'UploadRefused',
  { why: Schema.String },
) {}

export class ConnectionNotFound extends Schema.TaggedError<ConnectionNotFound>()(
  'ConnectionNotFound',
  { id: Schema.String },
) {}

export class PluginNotFound extends Schema.TaggedError<PluginNotFound>()(
  'PluginNotFound',
  { name: Schema.String },
) {}

export class PluginOff extends Schema.TaggedError<PluginOff>()('PluginOff', {
  plugin: Schema.String,
}) {}

const ById = ESchema.make('ById', { id: Schema.NonEmptyString }).build();

const RenamePayload = ESchema.make('RenamePayload', {
  id: Schema.NonEmptyString,
  displayName: Schema.NullOr(
    Schema.String.check(Schema.isMaxLength(DISPLAY_NAME_MAX)),
  ),
}).build();

const Named = Schema.String.check(Schema.isMaxLength(128));

const TurnOnPayload = ESchema.make('TurnOnPayload', {
  id: Schema.NonEmptyString,
  plugin: Named,
  runner: Runner,
}).build();

const PluginPayload = ESchema.make('PluginPayload', {
  id: Schema.NonEmptyString,
  plugin: Named,
}).build();

const Changed = Schema.Union([ConnectionNotFound, PluginNotFound, PluginOff]);

const UploadPayload = Schema.Struct({
  files: Schema.Record(Schema.String, Schema.Uint8Array),
  tables: Schema.NullOr(Schema.String),
});

const DeletePayload = Schema.Struct({ name: Named });

const Rpcs = RpcGroup.make(
  Rpc.make('List', {
    success: Schema.Array(Connection.schema),
  }),
  Rpc.make('Rename', {
    payload: RenamePayload.schema,
    success: Schema.Void,
    error: ConnectionNotFound,
  }),
  Rpc.make('Remove', {
    payload: ById.schema,
    success: Schema.Void,
  }),
  Rpc.make('Collection', {
    success: Schema.Array(CollectionPlugin.schema),
  }),
  Rpc.make('Yours', {
    success: Schema.Array(OwnPlugin),
  }),
  Rpc.make('Upload', {
    payload: UploadPayload,
    success: Uploaded,
    error: UploadRefused,
  }),
  Rpc.make('Delete', {
    payload: DeletePayload,
    success: Schema.Void,
    error: PluginNotFound,
  }),
  Rpc.make('Plugins', {
    payload: ById.schema,
    success: Schema.Array(ComputerPlugin),
    error: ConnectionNotFound,
  }),
  Rpc.make('TurnOn', {
    payload: TurnOnPayload.schema,
    success: Schema.Void,
    error: Schema.Union([ConnectionNotFound, PluginNotFound]),
  }),
  Rpc.make('TurnOff', {
    payload: PluginPayload.schema,
    success: Schema.Void,
    error: Changed,
  }),
  Rpc.make('Stop', {
    payload: PluginPayload.schema,
    success: Schema.Void,
    error: Changed,
  }),
  Rpc.make('Start', {
    payload: PluginPayload.schema,
    success: Schema.Void,
    error: Changed,
  }),
);

export const AppApi: Guarded<typeof Rpcs> = Authz.required(Rpcs);
