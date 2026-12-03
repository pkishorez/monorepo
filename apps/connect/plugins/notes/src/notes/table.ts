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

export const notesTable = StdTable.make('notes').primary('pk', 'sk').build();

export const noteRecords = notesTable
  .entity(NoteRecord)
  .primary({ pk: ['shelf'] })
  .build();
