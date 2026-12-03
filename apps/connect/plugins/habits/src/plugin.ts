import { Schema, SchemaTransformation } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Plugin } from '@kestack/connect-plugin';
import { isDay } from './habits/days.ts';

const nameSaying = (description: string) =>
  Schema.String.annotate({ description }).pipe(
    Schema.decodeTo(
      Schema.Trimmed.check(Schema.isMinLength(1), Schema.isMaxLength(80)),
      SchemaTransformation.trim(),
    ),
  );

const daySaying = (description: string) =>
  Schema.String.annotate({ description }).check(
    Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/),
    Schema.makeFilter((text: string) => isDay(text), {
      expected: 'a day on the calendar, as YYYY-MM-DD',
    }),
  );

export const Name = nameSaying('A name for the habit, 1 to 80 characters.');

export const Day = daySaying('A day on the calendar, as YYYY-MM-DD.');

export const Habit = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  createdAt: Schema.Finite,
  days: Schema.Array(Schema.String),
});
export type Habit = typeof Habit.Type;

export class HabitNotFound extends Schema.TaggedError<HabitNotFound>()(
  'HabitNotFound',
  { id: Schema.String },
) {}

export const HabitsApi = RpcGroup.make(
  Rpc.make('Watch', { success: Schema.Array(Habit), stream: true }),
  Rpc.make('Add', { payload: { name: Name }, success: Habit }),
  Rpc.make('Rename', {
    payload: { id: Schema.String, name: Name },
    success: Habit,
    error: HabitNotFound,
  }),
  Rpc.make('Mark', {
    payload: { id: Schema.String, day: Day, done: Schema.Boolean },
    success: Habit,
    error: HabitNotFound,
  }),
  Rpc.make('Remove', {
    payload: { id: Schema.String },
    success: Schema.Void,
    error: HabitNotFound,
  }),
);

const HabitId = Schema.String.annotate({
  description: 'The id of the habit, as list_habits gives it.',
});

const Listed = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  streak: Schema.Finite,
  days: Schema.Array(Schema.String),
});

export const HabitsTools = Toolkit.make(
  Tool.make('list_habits', {
    description:
      'Every daily habit kept on this Computer, oldest first, each with its id, its name, its current streak (days in a row up to today, or up to yesterday while today is not done yet) and the days it was done in the 30 days ending today, as YYYY-MM-DD. Give today as the user sees it.',
    parameters: Schema.Struct({
      today: daySaying(
        "Today's date where the user is, as YYYY-MM-DD: the 30 days end on it.",
      ),
    }),
    success: Schema.Struct({ habits: Schema.Array(Listed) }),
  }),
  Tool.make('mark_habit', {
    description:
      'Marks a habit done, or not done, on one day, and gives the habit back with every day it was done. Marking a day as it already is changes nothing. The day is a date where the user is: for "today", give their date in their own timezone.',
    parameters: Schema.Struct({
      id: HabitId,
      day: daySaying(
        "The day to mark, as YYYY-MM-DD, in the user's own timezone.",
      ),
      done: Schema.Boolean.annotate({
        description: 'true to tick the day off, false to clear it.',
      }),
    }),
    success: Habit,
    failure: HabitNotFound,
  }),
  Tool.make('add_habit', {
    description:
      'Starts keeping a new daily habit and gives it back with its id. Nothing is marked done yet.',
    parameters: Schema.Struct({
      name: nameSaying(
        'What the habit is, such as "Read 20 pages": 80 characters at most.',
      ),
    }),
    success: Habit,
  }),
  Tool.make('remove_habit', {
    description:
      'Deletes a habit and every day it was marked done, for every device. It cannot be undone, so ask the user first.',
    parameters: Schema.Struct({ id: HabitId }),
    success: Schema.Struct({ removed: Schema.String }),
    failure: HabitNotFound,
  }),
);

export const HabitsPlugin = Plugin.define({
  name: 'habits',
  title: 'Habits',
  about:
    'Daily habits kept on one Computer: tick each day off from any device and keep your streaks.',
  api: HabitsApi,
  tools: HabitsTools,
});
