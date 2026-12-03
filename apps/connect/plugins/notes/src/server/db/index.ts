import type { StdTableService } from '@kestack/std-toolkit/db';

export { NoteRecord } from './note.ts';
export { notesTable } from './table.ts';

export type NotesTable = StdTableService<'notes'>;
