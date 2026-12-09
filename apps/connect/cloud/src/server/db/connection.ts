import { Schema, Struct } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { InstanceStatuses } from '@kestack/connect-plugin';
import { LocalPlugin, Runner } from '@kestack/connect/heartbeat';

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

const KeptInstance = Schema.Struct({
  plugin: Schema.String,
  name: Schema.String,
  runner: Runner,
  running: Schema.Boolean,
});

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
  .build();

export type ConnectionRecord = typeof ConnectionRecord.Type;
