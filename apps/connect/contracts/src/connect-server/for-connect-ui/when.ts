import { Schema } from 'effect';

export const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export const Weekday = Schema.Literals(WEEKDAYS);

const Time = Schema.String.check(
  Schema.isPattern(/^([01]\d|2[0-3]):[0-5]\d$/),
).annotate({ examples: ['09:00'] });

const Day = Schema.String.check(
  Schema.isPattern(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/),
).annotate({ examples: ['2026-01-05'] });

export const When = Schema.Union([
  Schema.Struct({ _tag: Schema.Literal('Once'), day: Day, time: Time }),
  Schema.Struct({
    _tag: Schema.Literal('Weekly'),
    days: Schema.Array(Weekday).check(Schema.isMinLength(1)),
    time: Time,
  }),
]);

const WORKDAYS = WEEKDAYS.slice(0, 5);

const FORMAT = {
  weekday: new Intl.DateTimeFormat('en-GB', { weekday: 'long' }),
  day: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' }),
  time: new Intl.DateTimeFormat('en-GB', { timeStyle: 'short' }),
};

export const dayLine = (at: Date) =>
  `${FORMAT.weekday.format(at)} ${FORMAT.day.format(at)}`;

export const momentLine = (at: Date) =>
  `${dayLine(at)}, ${FORMAT.time.format(at)}`;

export const momentAt = (day: string, time: string) =>
  new Date(`${day}T${time}`);

const isEvery = (
  days: ReadonlyArray<Weekday>,
  others: ReadonlyArray<Weekday>,
) => days.length === others.length && others.every((day) => days.includes(day));

export const repeatFor = (when: When) => {
  if (when._tag === 'Once') return 'Once';
  if (isEvery(when.days, WEEKDAYS)) return 'Every day';
  return isEvery(when.days, WORKDAYS) ? 'Weekdays' : 'Every week';
};

export const whenLine = (when: When) => {
  if (when._tag === 'Once')
    return `Once, ${dayLine(momentAt(when.day, when.time))} ${when.day.slice(0, 4)} at ${when.time}`;
  const repeat = repeatFor(when);
  const days = WEEKDAYS.filter((day) => when.days.includes(day));
  const every =
    repeat === 'Every week'
      ? `Every ${[days.slice(0, -1).join(', '), ...days.slice(-1)].filter(Boolean).join(' and ')}`
      : repeat;
  return `${every} at ${when.time}`;
};

export type Weekday = typeof Weekday.Type;
export type When = typeof When.Type;
export type Repeat = ReturnType<typeof repeatFor>;
