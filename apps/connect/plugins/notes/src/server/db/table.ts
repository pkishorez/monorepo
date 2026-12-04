import { StdTable } from '@kestack/std-toolkit/db';
import { NoteRecord } from './note.ts';

const table = StdTable.define('notes').primary('pk', 'sk').build();

const notes = table
  .entity(NoteRecord)
  .primary({ pk: ['shelf'] })
  .build();

export const notesTable = StdTable.make(table, { notes });
