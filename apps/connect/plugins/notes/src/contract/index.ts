import { Schema } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Plugin } from '@kestack/connect-plugin';

export const Title = Schema.String.check(Schema.isMaxLength(200));

export const Body = Schema.String.check(Schema.isMaxLength(100_000));

export const Note = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  body: Schema.String,
  pinned: Schema.Boolean,
  version: Schema.Finite,
  createdAt: Schema.Finite,
  updatedAt: Schema.Finite,
});

export class NoteNotFound extends Schema.TaggedError<NoteNotFound>()(
  'NoteNotFound',
  { id: Schema.String },
) {}

export class NoteChanged extends Schema.TaggedError<NoteChanged>()(
  'NoteChanged',
  { note: Note },
) {}

export const NotesApi = RpcGroup.make(
  Rpc.make('Watch', { success: Schema.Array(Note), stream: true }),
  Rpc.make('Create', { payload: { title: Title }, success: Note }),
  Rpc.make('Save', {
    payload: {
      id: Schema.String,
      title: Title,
      body: Body,
      version: Schema.Finite,
    },
    success: Note,
    error: Schema.Union([NoteNotFound, NoteChanged]),
  }),
  Rpc.make('Pin', {
    payload: { id: Schema.String, pinned: Schema.Boolean },
    success: Note,
    error: NoteNotFound,
  }),
  Rpc.make('Remove', {
    payload: { id: Schema.String },
    success: Schema.Void,
    error: NoteNotFound,
  }),
);

const ById = Schema.Struct({
  id: Schema.String.annotate({
    description: 'The id of the note, as list_notes gives it.',
  }),
});

export const Listed = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  pinned: Schema.Boolean,
  updatedAt: Schema.Finite,
});

export const NotesTools = Toolkit.make(
  Tool.make('list_notes', {
    description:
      'Every note on this Computer, pinned first then newest, each with its id, title, whether it is pinned and when it last changed (ms since the epoch).',
    parameters: Tool.EmptyParams,
    success: Schema.Struct({ notes: Schema.Array(Listed) }),
  }),
  Tool.make('read_note', {
    description: 'The whole of one note: its title and its body in Markdown.',
    parameters: ById,
    success: Note,
    failure: NoteNotFound,
  }),
  Tool.make('write_note', {
    description: 'Writes a new note and gives it back with its id.',
    parameters: Schema.Struct({
      title: Title.annotate({
        description: 'A short title, 200 characters at most.',
      }),
      body: Body.annotate({ description: 'The note itself, in Markdown.' }),
    }),
    success: Note,
  }),
  Tool.make('append_to_note', {
    description:
      'Adds text to the end of a note, on a new line, and gives the note back.',
    parameters: Schema.Struct({
      id: ById.fields.id,
      text: Body.annotate({ description: 'What to add, in Markdown.' }),
    }),
    success: Note,
    failure: NoteNotFound,
  }),
);

export const NotesPlugin = Plugin.define({
  name: 'notes',
  title: 'Notes',
  about:
    'Notes kept on one Computer and edited live from every device: write, pin, search and delete them.',
  api: NotesApi,
  tools: NotesTools,
});

export type Note = typeof Note.Type;
