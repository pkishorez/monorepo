import { Direction, Entry } from '../../actions.ts';
import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const fields = {
  list: Schema.String,
  topic: Schema.String,
  agent: Schema.Literals(['codex', 'claude']),
  model: Schema.String,
  voice: Schema.Literals(['kokoro', 'gemini']),
  createdAt: Schema.Finite,
  state: Schema.Literals(['queued', 'working', 'ready', 'failed']),
  progress: Schema.String,
  sources: Schema.Array(Schema.String),
  watched: Schema.Array(Schema.Finite),
  lessons: Schema.Array(
    Schema.Struct({
      title: Schema.String,
      transcript: Schema.String,
      path: Schema.NullOr(Schema.String),
    }),
  ),
};
export const SeriesRecord = EntityESchema.make('Series', 'id', fields)
  .evolve('v2', { direction: Schema.NullOr(Direction) }, (old) => ({
    ...old,
    direction: null,
  }))
  .build();
const Stored = Schema.Struct({
  id: Schema.String,
  ...fields,
  direction: Schema.NullOr(Direction),
});
export const ResponseRecord = EntityESchema.make('Response', 'id', {
  series: Schema.String,
  createdAt: Schema.Finite,
  status: Schema.String,
  answer: Schema.String,
}).build();
export const MigrationRecord = EntityESchema.make('Migration', 'id', {
  completedAt: Schema.Finite,
}).build();
const { id: _id, ...eventFields } = Entry.fields;
export const JournalRecord = EntityESchema.make('Journal', 'id', {
  list: Schema.String,
  ...eventFields,
}).build();
const table = StdTable.define('ai-explainer').primary('pk', 'sk').build();
export const explainerTable = StdTable.make(table, {
  journal: table
    .entity(JournalRecord)
    .primary({ pk: ['list'] })
    .build(),
  series: table
    .entity(SeriesRecord)
    .primary({ pk: ['list'] })
    .build(),
  responses: table
    .entity(ResponseRecord)
    .primary({ pk: ['series'] })
    .build(),
  migrations: table.entity(MigrationRecord).primary().build(),
});
export type Stored = typeof Stored.Type;
