import { Schema } from 'effect';
import { Page } from '@kestack/kabuki/routing';
import { ConnectUiHost, InstanceApi } from '@kestack/connect-plugin/ui';
import { Habit } from '@kestack/connect-plugin-habits/api';

export const HabitArgs = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
});

export const Watched = Schema.Union([
  Schema.TaggedStruct('Heard', {
    habits: Schema.Array(Habit),
    count: Schema.Finite,
  }),
  Schema.TaggedStruct('Failed', { why: Schema.String }),
]);
export type Watched = typeof Watched.Type;

export const HabitPage = Page.define({
  description:
    'One habit: its streaks, its last twelve weeks, and renaming or deleting it.',
  path: '/h/:id',
  params: { id: Schema.String },
});

export const HabitsShape = Page.define({
  description:
    'The habits Plugin on one Computer: every habit with its last days to tick off, each habit a page under it.',
  path: '/',
  requires: [InstanceApi, ConnectUiHost],
  pages: { Habit: HabitPage },
  data: {
    watched: { schema: Schema.NullOr(Watched), initial: null },
    today: { schema: Schema.NullOr(Schema.String), initial: null },
  },
  model: { renaming: Schema.Record(Schema.String, Schema.String) },
  message: {
    RenameAsked: HabitArgs.fields,
    RenameEnded: { id: Schema.String },
    RemoveConfirmed: HabitArgs.fields,
  },
});
