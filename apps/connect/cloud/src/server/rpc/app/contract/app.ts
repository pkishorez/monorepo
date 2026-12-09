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

export const ComputerInstance = Schema.Struct({
  plugin: Schema.String,
  name: Schema.String,
  runner: Runner,
  running: Schema.Boolean,
  hash: PluginHash,
  status: Schema.NullOr(PluginStatus),
});
export type ComputerInstance = typeof ComputerInstance.Type;

export const ComputerLocal = Schema.Struct({
  name: PluginName,
  title: Schema.String,
  about: Schema.String,
  hash: PluginHash,
});
export type ComputerLocal = typeof ComputerLocal.Type;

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
  .build();
export type Connection = typeof Connection.Type;

export const CatalogPlugin = ESchema.make('CatalogPlugin', {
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
  .build();
export type CatalogPlugin = typeof CatalogPlugin.Type;

export class ConnectionNotFound extends Schema.TaggedError<ConnectionNotFound>()(
  'ConnectionNotFound',
  { id: Schema.String },
) {}

export class PluginNotFound extends Schema.TaggedError<PluginNotFound>()(
  'PluginNotFound',
  { name: Schema.String },
) {}

export class InvalidInstanceName extends Schema.TaggedError<InvalidInstanceName>()(
  'InvalidInstanceName',
  { name: Schema.String },
) {}

export class InstanceExists extends Schema.TaggedError<InstanceExists>()(
  'InstanceExists',
  { plugin: Schema.String, name: Schema.String },
) {}

export class InstanceNotFound extends Schema.TaggedError<InstanceNotFound>()(
  'InstanceNotFound',
  { plugin: Schema.String, name: Schema.String },
) {}

const ById = ESchema.make('ById', { id: Schema.NonEmptyString }).build();

const RenamePayload = ESchema.make('RenamePayload', {
  id: Schema.NonEmptyString,
  displayName: Schema.NullOr(
    Schema.String.check(Schema.isMaxLength(DISPLAY_NAME_MAX)),
  ),
}).build();

const Named = Schema.String.check(Schema.isMaxLength(128));

const TrustPayload = ESchema.make('TrustPayload', {
  id: Schema.NonEmptyString,
  plugin: PluginName,
  trusted: Schema.Boolean,
}).build();

const AddPayload = ESchema.make('AddPayload', {
  id: Schema.NonEmptyString,
  plugin: Named,
  name: Named,
  runner: Runner,
}).build();

const InstancePayload = ESchema.make('InstancePayload', {
  id: Schema.NonEmptyString,
  plugin: Named,
  name: Named,
}).build();

const Changed = Schema.Union([
  ConnectionNotFound,
  PluginNotFound,
  InstanceNotFound,
]);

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
  Rpc.make('Trust', {
    payload: TrustPayload.schema,
    success: Schema.Void,
    error: ConnectionNotFound,
  }),
  Rpc.make('Catalog', {
    success: Schema.Array(CatalogPlugin.schema),
  }),
  Rpc.make('Instances', {
    payload: ById.schema,
    success: Schema.Array(ComputerInstance),
    error: ConnectionNotFound,
  }),
  Rpc.make('AddInstance', {
    payload: AddPayload.schema,
    success: Schema.Void,
    error: Schema.Union([
      ConnectionNotFound,
      PluginNotFound,
      InvalidInstanceName,
      InstanceExists,
    ]),
  }),
  Rpc.make('DeleteInstance', {
    payload: InstancePayload.schema,
    success: Schema.Void,
    error: Changed,
  }),
  Rpc.make('StopInstance', {
    payload: InstancePayload.schema,
    success: Schema.Void,
    error: Changed,
  }),
  Rpc.make('StartInstance', {
    payload: InstancePayload.schema,
    success: Schema.Void,
    error: Changed,
  }),
);

export const AppApi: Guarded<typeof Rpcs> = Authz.required(Rpcs);
