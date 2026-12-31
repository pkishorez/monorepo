import { appReplica } from '@kestack/connect-sdk/ui';
import { ALL, AppContract } from '../contract.ts';

const app = appReplica(AppContract);

const Notes = app.collection('Notes');

export const NoteList = Notes.all;

export const AddNote = app.mutation('AddNote', {
  changes: Notes,
  optimistic: ({ noteId, text }, notes) =>
    notes.insert({ noteId, text, list: ALL }),
});

export const DeleteNote = app.mutation('DeleteNote', {
  changes: Notes,
  optimistic: ({ noteId }, notes) => notes.delete(noteId),
});

export const replicaLayer = Notes.layer;
