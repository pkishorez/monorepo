import { DateTime, Duration, Option, Schema } from 'effect';
import { EntityESchema } from '../../../../eschema/entity-eschema/index.js';
import { ESchema } from '../../../../eschema/eschema/index.js';
import { StdTable } from '../../table/index.js';

const definition = StdTable.define('portable-conformance')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .gsi('GSI1', 'GSI1PK', 'GSI1SK')
  .build();

const itemSchema = EntityESchema.make('Item', 'itemId', {
  category: Schema.String,
  label: Schema.String,
  value: Schema.Finite,
}).build();

const itemDefinition = definition
  .entity(itemSchema)
  .primary({ pk: ['category'] })
  .index('LSI1', 'byValue', { sk: ['label'] })
  .index('GSI1', 'byLabel', { pk: ['category'], sk: ['label'] })
  .build();

const otherItemSchema = EntityESchema.make('OtherItem', 'itemId', {
  category: Schema.String,
  label: Schema.String,
}).build();

const otherItemDefinition = definition
  .entity(otherItemSchema)
  .primary({ pk: ['category'] })
  .build();

const compoundItemSchema = EntityESchema.make('CompoundItem', 'itemId', {
  category: Schema.String,
  segment: Schema.String,
  label: Schema.NullOr(Schema.String),
}).build();

const compoundItemDefinition = definition
  .entity(compoundItemSchema)
  .primary({ pk: ['category'] })
  .index('GSI1', 'bySegment', {
    pk: ['category'],
    sk: ['segment', 'label'],
  })
  .build();

const configSchema = ESchema.make('Config', {
  theme: Schema.String,
  count: Schema.Finite,
}).build();

const configDefinition = definition
  .singleEntity(configSchema)
  .default({ theme: 'light', count: 0 });

const migratedSchema = EntityESchema.make('MigratedItem', 'itemId', {
  category: Schema.String,
  label: Schema.String,
})
  .evolve('v2', { note: Schema.String }, (previous) => ({
    ...previous,
    note: 'migrated',
  }))
  .build();

const migratedItemDefinition = definition
  .entity(migratedSchema)
  .primary({ pk: ['category'] })
  .build();

const docSchema = EntityESchema.make('Doc', 'docId', {
  board: Schema.Struct({ id: Schema.String }),
  rank: Schema.Finite,
  dueAt: Schema.DateFromString,
  owner: Schema.Union([
    Schema.Struct({ kind: Schema.Literal('user'), userId: Schema.String }),
    Schema.Struct({
      kind: Schema.Literal('team'),
      teamId: Schema.String,
      seat: Schema.Finite,
    }),
  ]),
}).build();

const docDefinition = definition
  .entity(docSchema)
  .primary({ pk: ['board.id'] })
  .index('LSI1', 'byRank', { sk: ['rank'] })
  .index('GSI1', 'byTeamSeat', { pk: ['owner.teamId'], sk: ['owner.seat'] })
  .build();

const windowSchema = ESchema.make('Window', {
  from: Schema.DateFromString,
  to: Schema.NullOr(Schema.DateFromString),
}).build();

const richSchema = EntityESchema.make('Rich', 'richId', {
  category: Schema.String,
  createdAt: Schema.DateFromString,
  size: Schema.BigIntFromString,
  closedAt: Schema.OptionFromNullOr(Schema.DateTimeUtcFromString),
  timeout: Schema.DurationFromMillis,
  window: windowSchema.schema,
  history: Schema.Array(
    Schema.Struct({ at: Schema.DateFromString, note: Schema.String }),
  ),
  byDay: Schema.Record(Schema.String, Schema.DateFromString),
  event: Schema.Union([
    Schema.Struct({ kind: Schema.Literal('due'), at: Schema.DateFromString }),
    Schema.Struct({ kind: Schema.Literal('none') }),
  ]),
})
  .evolve('v2', { rank: Schema.Finite }, (v1) => ({
    ...v1,
    rank: v1.createdAt.getUTCFullYear(),
  }))
  .build();

const richDefinition = definition
  .entity(richSchema)
  .primary({ pk: ['category'] })
  .index('GSI1', 'byEventKind', { pk: ['event.kind'], sk: ['rank'] })
  .build();

export const richValue = (
  richId: string,
  rank: number,
): typeof richSchema.Type => ({
  richId,
  category: 'rich',
  createdAt: new Date('2026-01-02T03:04:05.006Z'),
  size: 12345678901234567890n,
  closedAt: Option.some(DateTime.makeUnsafe('2026-02-01T00:00:00.000Z')),
  timeout: Duration.seconds(90),
  window: { from: new Date('2026-03-01T00:00:00.000Z'), to: null },
  history: [
    { at: new Date('2026-01-03T00:00:00.000Z'), note: 'opened' },
    { at: new Date('2026-01-04T00:00:00.000Z'), note: 'moved' },
  ],
  byDay: { monday: new Date('2026-01-05T00:00:00.000Z') },
  event: { kind: 'due', at: new Date('2026-04-01T00:00:00.000Z') },
  rank,
});

export const conformanceTable = StdTable.make(definition, {
  item: itemDefinition,
  otherItem: otherItemDefinition,
  compoundItem: compoundItemDefinition,
  config: configDefinition,
  migratedItem: migratedItemDefinition,
  doc: docDefinition,
  rich: richDefinition,
});
