import { Schema } from 'effect';
import { ESchema } from '@kestack/std-toolkit/eschema';
import {
  PluginHash,
  PluginName,
  PluginSource,
  PluginStatus,
  PluginUses,
  Reach,
  Runner,
  Statuses,
} from '../shared/index.js';

const Bounded = (max: number) =>
  Schema.NonEmptyString.check(Schema.isMaxLength(max));

const Detail = Schema.String.check(Schema.isMaxLength(2000));

export const Address = Bounded(256).check(
  Schema.isPattern(/^https:\/\/[^/?#\s]+$/),
);

const VersionV4 = Schema.Struct({
  hash: PluginHash,
  url: Schema.String,
  minCli: Schema.String,
});

const PluginV4 = Schema.Struct({
  plugin: Schema.String,
  runner: Runner,
  running: Schema.Boolean,
  version: VersionV4,
});
type PluginV4 = typeof PluginV4.Type;

export const Version = Schema.Struct({
  hash: PluginHash,
  url: Schema.String,
  minCli: Schema.String,
  fresh: Schema.Boolean,
});
export type Version = typeof Version.Type;

export const Plugin = Schema.Struct({
  plugin: Schema.String,
  runner: Runner,
  running: Schema.Boolean,
  version: Version,
});
export type Plugin = typeof Plugin.Type;

export const ListedPlugin = Schema.Struct({
  plugin: Schema.String,
  hash: PluginHash,
  about: Schema.String,
  mcp: Schema.Boolean,
  status: Schema.NullOr(PluginStatus),
});
export type ListedPlugin = typeof ListedPlugin.Type;

export const ListedComputer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  url: Schema.NullOr(Schema.String),
  key: Schema.String,
  lastSeen: Schema.Finite,
  reachable: Schema.Boolean,
  plugins: Schema.Array(ListedPlugin),
});
export type ListedComputer = typeof ListedComputer.Type;

export const PluginRun = Schema.Struct({
  plugin: PluginName,
  source: PluginSource,
  official: Schema.Boolean,
  on: Schema.Boolean,
  running: Schema.Boolean,
  runner: Runner,
  credential: Schema.String,
});
export type PluginRun = typeof PluginRun.Type;

export const ComputerKind = Schema.Literals(['mac', 'linux', 'windows']);
export type ComputerKind = typeof ComputerKind.Type;

export const ReportedPlugin = Schema.Struct({
  version: Schema.String.check(Schema.isMaxLength(128)),
  title: Schema.String.check(Schema.isMaxLength(200)),
  reach: Schema.optionalKey(Reach),
  status: PluginStatus,
  update: Schema.NullOr(Detail),
});
export type ReportedPlugin = typeof ReportedPlugin.Type;

const RunningVersions = Schema.Record(
  Schema.String,
  Schema.String.check(Schema.isMaxLength(128)),
);

const OldInstanceStatuses = Schema.Record(
  Schema.String,
  Schema.Record(Schema.String, PluginStatus),
);
type OldInstanceStatuses = typeof OldInstanceStatuses.Type;

const OldRelease = Schema.Struct({
  hash: PluginHash,
  url: Schema.String,
  minConnect: Schema.String,
});

const OldInstance = Schema.Struct({
  plugin: Schema.String,
  name: Schema.String,
  runner: Runner,
  running: Schema.Boolean,
  release: OldRelease,
});
type OldInstance = typeof OldInstance.Type;

const OldListedInstance = Schema.Struct({
  plugin: Schema.String,
  name: Schema.String,
  hash: PluginHash,
  about: Schema.String,
  mcp: Schema.Boolean,
  status: Schema.NullOr(PluginStatus),
});

const OldListedComputer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  url: Schema.NullOr(Schema.String),
  key: Schema.String,
  lastSeen: Schema.Finite,
  reachable: Schema.Boolean,
  instances: Schema.Array(OldListedInstance),
});
type OldListedComputer = typeof OldListedComputer.Type;

const OldPackageFiles = Schema.Struct({
  'server.mjs': Schema.optionalKey(PluginHash),
  'ui.mjs': Schema.optionalKey(PluginHash),
  'ui.css': Schema.optionalKey(PluginHash),
  'ui.html': Schema.optionalKey(PluginHash),
  'icon.svg': Schema.optionalKey(PluginHash),
});

const LocalPlugin = Schema.Struct({
  name: PluginName,
  title: Schema.String,
  about: Schema.String,
  hash: PluginHash,
  uses: PluginUses,
  files: OldPackageFiles,
});

const DEFAULT = 'default';

const UNKNOWN_MIN_CONNECT = '0.0.0';

const OldStatus = Schema.Struct({
  state: Schema.Literals(['Downloading', 'Starting', 'Ready', 'Failed']),
  detail: Schema.NullOr(Detail),
});
type OldStatus = typeof OldStatus.Type;

const OldStatuses = Schema.Record(Schema.String, OldStatus);
type OldStatuses = typeof OldStatuses.Type;

const OldComputer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  url: Schema.NullOr(Schema.String),
  key: Schema.String,
  lastSeen: Schema.Finite,
  reachable: Schema.Boolean,
  plugins: Schema.Record(
    Schema.String,
    Schema.Struct({
      hash: PluginHash,
      about: Schema.String,
      mcp: Schema.Boolean,
    }),
  ),
  statuses: OldStatuses,
});
type OldComputer = typeof OldComputer.Type;

const isDefault = ({ name }: { readonly name: string }) => name === DEFAULT;

const flatStatuses = (old: OldInstanceStatuses): Statuses =>
  Object.fromEntries(
    Object.entries(old).flatMap(([plugin, named]) =>
      Object.hasOwn(named, DEFAULT) ? [[plugin, named[DEFAULT]!]] : [],
    ),
  );

const pluginOf = ({
  plugin,
  runner,
  running,
  release: { hash, url, minConnect },
}: OldInstance): PluginV4 => ({
  plugin,
  runner,
  running,
  version: { hash, url, minCli: minConnect },
});

const listedOf = ({
  instances,
  ...computer
}: OldListedComputer): ListedComputer => ({
  ...computer,
  plugins: instances
    .filter(isDefault)
    .map(({ plugin, hash, about, mcp, status }) => ({
      plugin,
      hash,
      about,
      mcp,
      status,
    })),
});

const fromOld = ({ state, detail }: OldStatus): PluginStatus => {
  switch (state) {
    case 'Downloading':
      return { _tag: 'Preparing' };
    case 'Starting':
      return { _tag: 'Starting', line: detail };
    case 'Ready':
      return { _tag: 'Ready' };
    case 'Failed':
      return { _tag: 'Failed', why: detail ?? 'failed' };
  }
};

const statusesOf = (old: OldStatuses): OldInstanceStatuses =>
  Object.fromEntries(
    Object.entries(old).map(([plugin, status]) => [
      plugin,
      { [DEFAULT]: fromOld(status) },
    ]),
  );

const computerOf = ({
  plugins,
  statuses,
  ...rest
}: OldComputer): OldListedComputer => ({
  ...rest,
  instances: Object.entries(plugins).map(([plugin, listed]) => {
    const status = Object.hasOwn(statuses, plugin)
      ? statuses[plugin]
      : undefined;
    return {
      plugin,
      name: DEFAULT,
      ...listed,
      status: status === undefined ? null : fromOld(status),
    };
  }),
});

export const Report = ESchema.make('Report', {
  id: Bounded(64),
  name: Bounded(64),
  version: Schema.String.check(Schema.isMaxLength(32)),
  url: Schema.NullOr(Address),
  key: Bounded(128),
})
  .evolve('v2', { statuses: OldStatuses }, (v1) => ({
    ...v1,
    statuses: {},
  }))
  .evolve('v3', { statuses: OldInstanceStatuses }, (v2) => ({
    ...v2,
    statuses: statusesOf(v2.statuses),
  }))
  .evolve('v4', { locals: Schema.Array(LocalPlugin) }, (v3) => ({
    ...v3,
    locals: [],
  }))
  .evolve(
    'v5',
    { locals: null },
    ({ id, name, version, url, key, statuses }) => ({
      id,
      name,
      version,
      url,
      key,
      statuses,
    }),
  )
  .evolve('v6', { statuses: Statuses }, (v5) => ({
    ...v5,
    statuses: flatStatuses(v5.statuses),
  }))
  .evolve('v7', { versions: RunningVersions }, (v6) => ({
    ...v6,
    versions: {},
  }))
  .evolve(
    'v8',
    {
      statuses: null,
      versions: null,
      kind: Schema.NullOr(ComputerKind),
      plugins: Schema.Record(Schema.String, ReportedPlugin),
    },
    ({ statuses, versions, ...v7 }) => ({
      ...v7,
      kind: null,
      plugins: Object.fromEntries(
        Object.entries(statuses).map(([plugin, status]) => [
          plugin,
          {
            version: Object.hasOwn(versions, plugin) ? versions[plugin]! : '',
            title: plugin,
            status,
            update: null,
          },
        ]),
      ),
    }),
  )
  .build();
export type Report = typeof Report.Type;

export const Answer = ESchema.make('Answer', {
  plugins: Schema.Record(
    Schema.String,
    Schema.Struct({ hash: PluginHash, url: Schema.String }),
  ),
})
  .evolve('v2', { computers: Schema.Array(OldComputer) }, (v1) => ({
    ...v1,
    computers: [],
  }))
  .evolve(
    'v3',
    {
      plugins: null,
      instances: Schema.Array(OldInstance),
      computers: Schema.Array(OldListedComputer),
    },
    ({ plugins, computers }) => ({
      instances: Object.entries(plugins).map(([plugin, release]) => ({
        plugin,
        name: DEFAULT,
        runner: 'process' as const,
        running: true,
        release: { ...release, minConnect: UNKNOWN_MIN_CONNECT },
      })),
      computers: computers.map(computerOf),
    }),
  )
  .evolve(
    'v4',
    {
      instances: null,
      plugins: Schema.Array(PluginV4),
      computers: Schema.Array(ListedComputer),
    },
    ({ instances, computers }) => ({
      plugins: instances.filter(isDefault).map(pluginOf),
      computers: computers.map(listedOf),
    }),
  )
  .evolve('v5', { plugins: Schema.Array(Plugin) }, (v4) => ({
    ...v4,
    plugins: v4.plugins.map((plugin) => ({
      ...plugin,
      version: { ...plugin.version, fresh: false },
    })),
  }))
  .evolve('v6', { computers: null, plugins: Schema.Array(PluginRun) }, () => ({
    plugins: [],
  }))
  .build();
export type Answer = typeof Answer.Type;

export const AuthInfo = ESchema.make('AuthInfo', {
  url: Schema.String,
}).build();
export type AuthInfo = typeof AuthInfo.Type;

export class ConnectionRemoved extends Schema.TaggedError<ConnectionRemoved>()(
  'ConnectionRemoved',
  { id: Schema.String },
) {}

export class ConnectionTaken extends Schema.TaggedError<ConnectionTaken>()(
  'ConnectionTaken',
  { id: Schema.String },
) {}
