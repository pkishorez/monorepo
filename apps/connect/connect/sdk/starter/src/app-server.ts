import { Effect } from 'effect';
import { Refused } from '@kestack/connect-sdk/contract';
import { appHandlersLayer, defineAppServer } from '@kestack/connect-sdk/server';
import { StdTable } from '@kestack/std-toolkit/table';
import { ALL, AppContract, Note } from './contract.ts';

const table = StdTable.define('app')
  .primary('pk', 'sk')
  .lsi('LSI1', 'LSI1SK')
  .build();

const appTable = StdTable.make(table, {
  notes: table
    .entity(Note)
    .primary({ pk: ['list'] })
    .index('LSI1', 'byUpdate', { sk: ['_u'] })
    .build(),
});

const { notes } = appTable.entities;

const refused = (error: { readonly message?: string; readonly _tag: string }) =>
  new Refused({ why: error.message || error._tag });

export default defineAppServer({
  contract: AppContract,
  table: appTable,
  handlers: appHandlersLayer(AppContract, {
    Notes: {
      page: (after) =>
        notes
          .query('byUpdate', {
            pk: { list: ALL },
            '>': after === null ? null : { _u: after },
          })
          .pipe(Effect.mapError(refused)),
      notices: notes.subscribe({ list: ALL }),
    },
    AddNote: ({ noteId, text }) =>
      text.trim() === ''
        ? Effect.fail(new Refused({ why: 'A note needs some words' }))
        : notes
            .insert({ noteId, list: ALL, text: text.trim() })
            .pipe(Effect.mapError(refused)),
    DeleteNote: ({ noteId }) =>
      notes.delete({ list: ALL, noteId }).pipe(Effect.mapError(refused)),
  }),
});
