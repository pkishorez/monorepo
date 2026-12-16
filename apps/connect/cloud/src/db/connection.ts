import { Schema, Struct } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import {
  PluginHash,
  PluginName,
  PluginStatus,
  Statuses,
  Runner,
} from '@kestack/connect-plugin-contract/shared';

const DEFAULT = 'default';

const OldStatuses = Schema.Record(
  Schema.String,
  Schema.Struct({
    state: Schema.Literals(['Downloading', 'Starting', 'Ready', 'Failed']),
    detail: Schema.NullOr(Schema.String.check(Schema.isMaxLength(2000))),
  }),
);

const Detail = Schema.String.check(Schema.isMaxLength(2000));

const tagged = <
  const Tag extends string,
  const Fields extends Schema.Struct.Fields,
>(
  tag: Tag,
  fields: Fields,
) => Schema.Struct({ _tag: Schema.Literal(tag), ...fields });

const StatusesV3 = Schema.Record(
  Schema.String,
  Schema.Record(
    Schema.String,
    Schema.Union([
      tagged('Preparing', {}),
      tagged('Starting', { line: Schema.NullOr(Detail) }),
      tagged('Ready', {}),
      tagged('Failed', { why: Detail }),
      tagged('Stopped', {}),
    ]),
  ),
);

const InstanceStatuses = Schema.Record(
  Schema.String,
  Schema.Record(Schema.String, PluginStatus),
);
type InstanceStatuses = typeof InstanceStatuses.Type;

const KeptPlugin = Schema.Struct({
  plugin: Schema.String,
  runner: Runner,
  running: Schema.Boolean,
});

const KeptInstance = Schema.Struct({
  plugin: Schema.String,
  name: Schema.String,
  runner: Runner,
  running: Schema.Boolean,
});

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
  uses: Schema.Union([Schema.Literal('*'), Schema.Array(PluginName)]),
  files: OldPackageFiles,
});

const Reported = Schema.Struct({
  version: Schema.String,
  title: Schema.String,
  reach: Schema.optionalKey(Schema.Literal('all')),
  status: PluginStatus,
  update: Schema.NullOr(Schema.String),
});

const ReportedV11 = Schema.Struct({
  ...Reported.fields,
  takesLinks: Schema.optionalKey(Schema.Boolean),
});

const ReportedV13 = Schema.Struct({
  ...ReportedV11.fields,
  actions: Schema.optionalKey(Schema.Int),
});

const Generations = Schema.Record(Schema.String, Schema.Int);

const reportedOf = (
  statuses: Statuses,
  versions: Readonly<Record<string, string>>,
) =>
  Object.fromEntries(
    Object.entries(statuses).map(([plugin, status]) => [
      plugin,
      {
        version: Object.hasOwn(versions, plugin) ? versions[plugin]! : '',
        title: plugin,
        status,
        update: null,
      },
    ]),
  );

const defaultStatuses = (statuses: InstanceStatuses): Statuses =>
  Object.fromEntries(
    Object.entries(statuses).flatMap(([plugin, named]) =>
      Object.hasOwn(named, DEFAULT) ? [[plugin, named[DEFAULT]!]] : [],
    ),
  );

export const ConnectionRecord = EntityESchema.make('Connection', 'id', {
  name: Schema.String,
  version: Schema.String,
  url: Schema.NullOr(Schema.String),
  key: Schema.String,
  userId: Schema.String,
  lastSeen: Schema.Finite,
  signInId: Schema.NullOr(Schema.String),
  removedAt: Schema.NullOr(Schema.Finite),
  displayName: Schema.NullOr(Schema.String),
  choices: Schema.Record(
    Schema.String,
    Schema.Literals(['enabled', 'disabled']),
  ),
})
  .evolve('v2', { statuses: OldStatuses }, (v1) => ({
    ...v1,
    statuses: {},
  }))
  .evolve(
    'v3',
    {
      choices: null,
      statuses: StatusesV3,
      instances: Schema.Array(KeptInstance),
      deletedDefaults: Schema.Array(Schema.String),
    },
    (v2) => {
      const chosen = Object.entries(v2.choices);
      return {
        ...Struct.omit(v2, ['choices', 'statuses']),
        statuses: {},
        instances: chosen
          .filter(([, choice]) => choice === 'enabled')
          .map(([plugin]) => ({
            plugin,
            name: DEFAULT,
            runner: 'process' as const,
            running: true,
          })),
        deletedDefaults: chosen
          .filter(([, choice]) => choice === 'disabled')
          .map(([plugin]) => plugin),
      };
    },
  )
  .evolve('v4', { trusted: Schema.Array(Schema.String) }, (v3) => ({
    ...v3,
    trusted: [],
  }))
  .evolve('v5', { statuses: InstanceStatuses }, (v4) => v4)
  .evolve('v6', { locals: Schema.Array(LocalPlugin) }, (v5) => ({
    ...v5,
    locals: [],
  }))
  .evolve('v7', { trusted: null, locals: null }, (v6) =>
    Struct.omit(v6, ['trusted', 'locals']),
  )
  .evolve(
    'v8',
    {
      instances: null,
      deletedDefaults: null,
      statuses: Statuses,
      plugins: Schema.Array(KeptPlugin),
      turnedOff: Schema.Array(Schema.String),
    },
    (v7) => ({
      ...Struct.omit(v7, ['instances', 'deletedDefaults', 'statuses']),
      statuses: defaultStatuses(v7.statuses),
      plugins: v7.instances
        .filter(({ name }) => name === DEFAULT)
        .map(({ plugin, runner, running }) => ({ plugin, runner, running })),
      turnedOff: v7.deletedDefaults,
    }),
  )
  .evolve(
    'v9',
    { versions: Schema.Record(Schema.String, Schema.String) },
    (v8) => ({ ...v8, versions: {} }),
  )
  .evolve(
    'v10',
    {
      statuses: null,
      versions: null,
      kind: Schema.NullOr(Schema.Literals(['mac', 'linux', 'windows'])),
      reported: Schema.Record(Schema.String, Reported),
    },
    ({ statuses, versions, ...v9 }) => ({
      ...v9,
      kind: null,
      reported: reportedOf(statuses, versions),
    }),
  )
  .evolve(
    'v11',
    { reported: Schema.Record(Schema.String, ReportedV11) },
    (v10) => v10,
  )
  .evolve('v12', { rank: Schema.NullOr(Schema.Finite) }, (v11) => ({
    ...v11,
    rank: null,
  }))
  .evolve(
    'v13',
    {
      reported: Schema.Record(Schema.String, ReportedV13),
      contracts: Schema.NullOr(Generations),
    },
    (v12) => ({ ...v12, contracts: null }),
  )
  .build();

export type ConnectionRecord = typeof ConnectionRecord.Type;
