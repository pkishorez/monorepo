import { Schema, Struct } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Authz, type Guarded } from '@kestack/auth-toolkit';
import { ESchema } from '@kestack/std-toolkit/eschema';
import {
  ComputerKind,
  NotLocalName,
  OfficialApp,
  PluginHash,
  PluginName,
  PluginSource,
  PluginStatus,
  Runner,
  SourceInvalid,
} from '@kestack/connect-plugin-contract/shared';
import { Updated, UpdateFailed } from '@kestack/connect-cloud-contract/update';

export const HUB_PATH = '/rpc/app';

export const MCP_PATH = '/mcp';

export const DISPLAY_NAME_MAX = 64;

const DEFAULT = 'default';

const Address = Schema.NonEmptyString.check(Schema.isMaxLength(256)).check(
  Schema.isPattern(/^https:\/\/[^/?#\s]+$/),
);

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

const HashedPlugin = Schema.Struct({
  plugin: Schema.String,
  runner: Runner,
  running: Schema.Boolean,
  hash: PluginHash,
  status: Schema.NullOr(PluginStatus),
});

const PluginOnV8 = Schema.Struct({
  plugin: Schema.String,
  runner: Runner,
  running: Schema.Boolean,
  on: Schema.Boolean,
  version: Schema.NullOr(Schema.String),
  status: Schema.NullOr(PluginStatus),
});

const ComputerPluginV9 = Schema.Struct({
  ...PluginOnV8.fields,
  title: Schema.NullOr(Schema.String),
  update: Schema.NullOr(Schema.String),
});

export const ComputerPlugin = Schema.Struct({
  ...ComputerPluginV9.fields,
  takesLinks: Schema.Boolean,
});
export type ComputerPlugin = typeof ComputerPlugin.Type;

const ComputerLocal = Schema.Struct({
  name: PluginName,
  title: Schema.String,
  about: Schema.String,
  hash: PluginHash,
});

export const Behind = Schema.Struct({
  cli: Schema.NullOr(Schema.String),
  plugins: Schema.Array(Schema.String),
  required: Schema.Boolean,
  requiredPlugins: Schema.Array(Schema.String),
});
export type Behind = typeof Behind.Type;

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
    { instances: null, plugins: Schema.Array(HashedPlugin) },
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
  .evolve(
    'v8',
    { url: null, key: null, plugins: Schema.Array(PluginOnV8) },
    (v7) => ({
      ...Struct.omit(v7, ['url', 'key']),
      plugins: v7.plugins.map(({ plugin, runner, running, status }) => ({
        plugin,
        runner,
        running,
        on: true,
        version: null,
        status,
      })),
    }),
  )
  .evolve(
    'v9',
    {
      kind: Schema.NullOr(ComputerKind),
      plugins: Schema.Array(ComputerPluginV9),
    },
    (v8) => ({
      ...v8,
      kind: null,
      plugins: v8.plugins.map((plugin) => ({
        ...plugin,
        title: null,
        update: null,
      })),
    }),
  )
  .evolve('v10', { plugins: Schema.Array(ComputerPlugin) }, (v9) => ({
    ...v9,
    plugins: v9.plugins.map((plugin) => ({ ...plugin, takesLinks: false })),
  }))
  .build();
export type Connection = typeof Connection.Type;

export const PluginEntry = ESchema.make('PluginEntry', {
  name: PluginName,
  source: PluginSource,
  official: Schema.Boolean,
  off: Schema.Array(Schema.String),
}).build();
export type PluginEntry = typeof PluginEntry.Type;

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

export class ReloadFailed extends Schema.TaggedError<ReloadFailed>()(
  'ReloadFailed',
  { why: Schema.String },
) {}

export class PluginTaken extends Schema.TaggedError<PluginTaken>()(
  'PluginTaken',
  { name: Schema.String },
) {}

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

const AddPayload = ESchema.make('AddPayload', {
  source: Schema.String.check(Schema.isMaxLength(512)),
})
  .evolve('v2', { computer: Schema.NullOr(Schema.String) }, (v1) => ({
    ...v1,
    computer: null,
  }))
  .build();

const InstallPayload = ESchema.make('InstallPayload', {
  id: Schema.NonEmptyString,
  plugin: Named,
  runner: Runner,
}).build();

const NamePayload = ESchema.make('NamePayload', { name: Named }).build();

export const REORDER_MAX = 256;

const ReorderPayload = ESchema.make('ReorderPayload', {
  ids: Schema.Array(Schema.NonEmptyString).check(
    Schema.isMaxLength(REORDER_MAX),
  ),
}).build();

const Changed = Schema.Union([ConnectionNotFound, PluginNotFound, PluginOff]);

const Rpcs = RpcGroup.make(
  Rpc.make('List', {
    success: Schema.Array(Connection.schema),
  }),
  Rpc.make('Listing', {
    success: Schema.Struct({
      computers: Schema.Array(Connection.schema),
      plugins: Schema.Array(PluginEntry.schema),
      behind: Schema.optionalKey(Schema.Record(Schema.String, Behind)),
    }),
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
  Rpc.make('Reorder', {
    payload: ReorderPayload.schema,
    success: Schema.Void,
  }),
  Rpc.make('PluginList', {
    success: Schema.Array(PluginEntry.schema),
  }),
  Rpc.make('AddPlugin', {
    payload: AddPayload.schema,
    success: PluginEntry.schema,
    error: Schema.Union([SourceInvalid, PluginTaken, NotLocalName]),
  }),
  Rpc.make('Releases', {
    success: Schema.Array(OfficialApp),
  }),
  Rpc.make('Install', {
    payload: InstallPayload.schema,
    success: PluginEntry.schema,
    error: Schema.Union([ConnectionNotFound, PluginNotFound]),
  }),
  Rpc.make('RemovePlugin', {
    payload: NamePayload.schema,
    success: Schema.Void,
    error: PluginNotFound,
  }),
  Rpc.make('TurnOn', {
    payload: TurnOnPayload.schema,
    success: Schema.Void,
    error: Schema.Union([ConnectionNotFound, PluginNotFound]),
  }),
  Rpc.make('TurnOff', {
    payload: PluginPayload.schema,
    success: Schema.Void,
    error: Schema.Union([ConnectionNotFound, PluginNotFound]),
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
  Rpc.make('Reload', {
    payload: PluginPayload.schema,
    success: Schema.Void,
    error: Schema.Union([
      ConnectionNotFound,
      PluginNotFound,
      PluginOff,
      ReloadFailed,
    ]),
  }),
  Rpc.make('Update', {
    payload: ById.schema,
    success: Updated,
    error: Schema.Union([ConnectionNotFound, UpdateFailed]),
  }),
);

export const HubApi: Guarded<typeof Rpcs> = Authz.required(Rpcs);
