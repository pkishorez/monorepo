import { Schema, Struct } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { InstanceStatuses, Runner } from '@kestack/connect/heartbeat';

const DEFAULT = 'default';

const OldStatuses = Schema.Record(
  Schema.String,
  Schema.Struct({
    state: Schema.Literals(['Downloading', 'Starting', 'Ready', 'Failed']),
    detail: Schema.NullOr(Schema.String.check(Schema.isMaxLength(2000))),
  }),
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
      statuses: InstanceStatuses,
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
  .build();

export type ConnectionRecord = typeof ConnectionRecord.Type;

export const connectionsTable = StdTable.make('connections')
  .primary('pk', 'sk')
  .gsi('GSI1', 'GSI1PK', 'GSI1SK')
  .build();

export const connections = connectionsTable
  .entity(ConnectionRecord)
  .primary({ pk: ['id'] })
  .index('GSI1', 'byOwner', { pk: ['userId'], sk: ['id'] })
  .build();
