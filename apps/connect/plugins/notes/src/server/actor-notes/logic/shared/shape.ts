import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { StdTableService } from '@kestack/std-toolkit/db';
import {
  Body,
  Listed,
  Note,
  NoteChanged,
  NoteNotFound,
  Title,
} from '../../../../contract/index.ts';
import { notesTable } from '../../../db/index.ts';

export const NotesShape = Actor.define('Notes', {
  description:
    'Every note on this Computer, read from its table once, then written one change at a time.',
  requires: [StdTableService(notesTable.logicalName)],
  model: {
    notes: Schema.Array(Note),
    turns: Schema.Array(Schema.String),
  },
  state: { Opening: {}, Open: {}, Failed: { why: Schema.String } },
  message: {
    Opened: { notes: Schema.Array(Note) },
    OpenFailed: { why: Schema.String },
    Asked: { turn: Schema.String },
    Wrote: { note: Note },
    Removed: { id: Schema.String },
    Finished: { turn: Schema.String },
  },
  operations: {
    watch: { stream: Schema.Array(Note) },
    list: { result: Schema.Struct({ notes: Schema.Array(Listed) }) },
    read: { args: { id: Schema.String }, result: Note, error: NoteNotFound },
    create: {
      args: { title: Title, body: Schema.optional(Body) },
      result: Note,
    },
    save: {
      args: {
        id: Schema.String,
        title: Title,
        body: Body,
        version: Schema.Finite,
      },
      result: Note,
      error: Schema.Union([NoteNotFound, NoteChanged]),
    },
    append: {
      args: { id: Schema.String, text: Body },
      result: Note,
      error: NoteNotFound,
    },
    pin: {
      args: { id: Schema.String, pinned: Schema.Boolean },
      result: Note,
      error: NoteNotFound,
    },
    remove: {
      args: { id: Schema.String },
      result: Schema.Void,
      error: NoteNotFound,
    },
  },
});
