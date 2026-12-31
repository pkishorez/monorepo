import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/table';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

const Kept = EntityESchema.make('Note', 'id', {
  owner: Schema.String,
  text: Schema.String,
  writtenAt: Schema.String,
}).build();

const table = StdTable.define('notes').primary('pk', 'sk').build();

export const notesTable = StdTable.make(table, {
  notes: table
    .entity(Kept)
    .primary({ pk: ['owner'] })
    .build(),
});
