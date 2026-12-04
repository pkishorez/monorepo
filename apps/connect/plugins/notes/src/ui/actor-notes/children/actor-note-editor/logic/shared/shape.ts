import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { ConnectUiHost, InstanceApi } from '@kestack/connect-plugin/ui';
import { Note } from '@kestack/connect-plugin-notes/api';

export const Saving = Schema.Union([
  Schema.TaggedStruct('Saved', {}),
  Schema.TaggedStruct('Saving', {}),
  Schema.TaggedStruct('Failed', { why: Schema.String }),
  Schema.TaggedStruct('Changed', { theirs: Note }),
]);
export type Saving = typeof Saving.Type;

export const Outcome = Schema.Union([
  Schema.TaggedStruct('Saved', { version: Schema.Finite }),
  Schema.TaggedStruct('Changed', { note: Note }),
  Schema.TaggedStruct('Failed', {}),
]);

export const SaveArgs = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  body: Schema.String,
  version: Schema.Finite,
  edits: Schema.Finite,
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const NoteEditorShape = Actor.define('NoteEditor', {
  description:
    'One note open to edit: saved a moment after each change, one save at a time, and kept until its last change is saved after it is left.',
  requires: [InstanceApi, ConnectUiHost, Navigation],
  input: Schema.Struct({ id: Schema.String, note: Schema.NullOr(Note) }),
  props: Schema.Struct({ note: Schema.NullOr(Note), shown: Schema.Boolean }),
  model: {
    id: Schema.String,
    title: Schema.String,
    body: Schema.String,
    base: Schema.Finite,
    dirty: Schema.Boolean,
    edits: Schema.Finite,
    sending: Schema.NullOr(Schema.Finite),
    again: Schema.Boolean,
    saving: Saving,
  },
  emits: { Edited: {}, PinChanged: { pinned: Schema.Boolean }, Settled: {} },
  message: {
    TitleTyped: asked(
      { title: Schema.String },
      'Change the note’s title; it is saved a moment after typing stops',
    ),
    BodyTyped: asked(
      { body: Schema.String },
      'Change the note itself, in Markdown; it is saved a moment after typing stops',
    ),
    TheirsUsed: asked(
      {},
      'After another device changed the note meanwhile, drop the text written here and take theirs',
    ),
    MineKept: asked(
      {},
      'After another device changed the note meanwhile, save the text written here over theirs',
    ),
    PinAsked: asked({}, 'Pin the note to the top of the list, or unpin it'),
    CopyAsked: asked({}, 'Copy the note’s text, as it is written here'),
    DeleteAsked: asked(
      {},
      'Delete the note from this Computer, for every device, once the App’s dialog is confirmed',
    ),
    BackAsked: asked({}, 'Go back to the list of notes'),
    TypingPaused: {},
    NoteLeft: {},
    SaveEnded: { edits: Schema.Finite, outcome: Outcome },
    Deleted: {},
    Settled: {},
  },
});
