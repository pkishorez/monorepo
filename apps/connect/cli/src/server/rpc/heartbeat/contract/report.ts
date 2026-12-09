import { Schema } from 'effect';
import {
  InstanceStatuses,
  PluginHash,
  PluginName,
  PluginStatus,
  PluginUses,
} from '@kestack/connect-plugin';
import { ESchema } from '@kestack/std-toolkit/eschema';

const Bounded = (max: number) =>
  Schema.NonEmptyString.check(Schema.isMaxLength(max));

const Detail = Schema.String.check(Schema.isMaxLength(2000));

export const Address = Bounded(256).check(
  Schema.isPattern(/^https:\/\/[^/?#\s]+$/),
);

export const Runner = Schema.Literals(['process', 'docker']);
export type Runner = typeof Runner.Type;

export const Release = Schema.Struct({
  hash: PluginHash,
  url: Schema.String,
  minConnect: Schema.String,
});
export type Release = typeof Release.Type;

export const Instance = Schema.Struct({
  plugin: Schema.String,
  name: Schema.String,
  runner: Runner,
  running: Schema.Boolean,
  release: Release,
});
export type Instance = typeof Instance.Type;

export const ListedInstance = Schema.Struct({
  plugin: Schema.String,
  name: Schema.String,
  hash: PluginHash,
  about: Schema.String,
  mcp: Schema.Boolean,
  status: Schema.NullOr(PluginStatus),
});
export type ListedInstance = typeof ListedInstance.Type;

export const ListedComputer = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  url: Schema.NullOr(Schema.String),
  key: Schema.String,
  lastSeen: Schema.Finite,
  reachable: Schema.Boolean,
  instances: Schema.Array(ListedInstance),
});
export type ListedComputer = typeof ListedComputer.Type;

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

const statusesOf = (old: OldStatuses): InstanceStatuses =>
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
}: OldComputer): ListedComputer => ({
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
  .evolve('v3', { statuses: InstanceStatuses }, (v2) => ({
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
      instances: Schema.Array(Instance),
      computers: Schema.Array(ListedComputer),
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
