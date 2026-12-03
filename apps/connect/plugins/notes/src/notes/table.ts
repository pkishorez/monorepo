import { Schema } from 'effect';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const SHELF = 'notes';

const NoteRecord = EntityESchema.make('Note', 'id', {
  shelf: Schema.String,
  title: Schema.String,
  body: Schema.String,
  pinned: Schema.Boolean,
  version: Schema.Finite,
  createdAt: Schema.Finite,
  updatedAt: Schema.Finite,
}).build();

const table = StdTable.define('notes').primary('pk', 'sk').build();

const notes = table
  .entity(NoteRecord)
  .primary({ pk: ['shelf'] })
  .build();

export const notesTable = StdTable.make(table, { notes });
