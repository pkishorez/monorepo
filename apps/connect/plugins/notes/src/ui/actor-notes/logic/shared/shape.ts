import { Schema } from 'effect';
import { Page } from '@kestack/kabuki/routing';
import { InstanceApi } from '@kestack/connect-plugin/ui';
import { Note } from '@kestack/connect-plugin-notes/api';

export const Heard = Schema.Union([
  Schema.TaggedStruct('Listed', {
    notes: Schema.Array(Note),
    at: Schema.Finite,
  }),
  Schema.TaggedStruct('Failed', { why: Schema.String }),
]);
export type Heard = typeof Heard.Type;

export const NotePage = Page.define({
  description:
    'One note open to edit, saved a moment after each change, with a choice when another device changed it meanwhile.',
  path: '/n/:id',
  params: { id: Schema.String },
});

export const NotesShape = Page.define({
  description:
    'The notes Plugin on this Computer: every note in a list to search, and each note a page under it.',
  path: '/',
  requires: [InstanceApi],
  pages: { Note: NotePage },
  data: { notes: { schema: Schema.NullOr(Heard), initial: null } },
  model: { kept: Schema.Array(Schema.String) },
  message: {
    Edited: { id: Schema.String },
    PinChanged: { id: Schema.String, pinned: Schema.Boolean },
    Settled: { id: Schema.String },
  },
});
