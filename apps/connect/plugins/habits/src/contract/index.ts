import { Schema, SchemaTransformation } from 'effect';
import { Tool, Toolkit } from 'effect/ai';
import { Rpc, RpcGroup } from 'effect/rpc';
import { Plugin } from '@kestack/connect-plugin';

const SHAPE = /^\d{4}-\d{2}-\d{2}$/;

const DAY_MS = 86_400_000;

const twoDigits = (value: number) => String(value).padStart(2, '0');

const timeOf = (day: string): number => {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number);
  const at = new Date(0);
  at.setUTCFullYear(year, month - 1, date);
  return at.getTime();
};

const dayAt = (time: number): string => {
  const at = new Date(time);
  return `${String(at.getUTCFullYear()).padStart(4, '0')}-${twoDigits(at.getUTCMonth() + 1)}-${twoDigits(at.getUTCDate())}`;
};

export const isDay = (text: string): boolean =>
  SHAPE.test(text) && dayAt(timeOf(text)) === text;

export const dayOf = (date: Date): string =>
  `${String(date.getFullYear()).padStart(4, '0')}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;

export const addDays = (day: string, count: number): string =>
  dayAt(timeOf(day) + count * DAY_MS);

export const weekdayOf = (day: string): number =>
  (new Date(timeOf(day)).getUTCDay() + 6) % 7;

export const lastDays = (end: string, count: number): ReadonlyArray<string> =>
  Array.from({ length: Math.max(0, count) }, (_, index) =>
    addDays(end, index - count + 1),
  );

export const weeksEnding = (
  end: string,
  count: number,
): ReadonlyArray<ReadonlyArray<string>> => {
  const monday = addDays(end, -weekdayOf(end) - 7 * (count - 1));
  return Array.from({ length: Math.max(0, count) }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => addDays(monday, week * 7 + day)),
  );
};

export const doneIn = (
  days: ReadonlyArray<string>,
  end: string,
  count: number,
): ReadonlyArray<string> => {
  const first = addDays(end, 1 - count);
  return [...new Set(days)].filter((day) => day >= first && day <= end).sort();
};

export const currentStreak = (
  days: ReadonlyArray<string>,
  asOf: string,
): number => {
  const done = new Set(days);
  let day = done.has(asOf) ? asOf : addDays(asOf, -1);
  let streak = 0;
  while (done.has(day)) {
    streak += 1;
    day = addDays(day, -1);
  }
  return streak;
};

export const longestStreak = (days: ReadonlyArray<string>): number => {
  let longest = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of [...new Set(days)].sort()) {
    run = previous !== null && addDays(previous, 1) === day ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = day;
  }
  return longest;
};

export const NAME_MAX = 80;

const nameSaying = (description: string) =>
  Schema.String.annotate({ description }).pipe(
    Schema.decodeTo(
      Schema.Trimmed.check(Schema.isMinLength(1), Schema.isMaxLength(NAME_MAX)),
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

export const Listed = Schema.Struct({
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

export type Habit = typeof Habit.Type;
export type Listed = typeof Listed.Type;
