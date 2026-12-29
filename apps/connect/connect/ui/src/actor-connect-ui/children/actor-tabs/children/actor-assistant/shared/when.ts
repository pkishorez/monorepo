import {
  dayLine,
  momentAt,
  repeatFor,
  WEEKDAYS,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type {
  Repeat,
  Weekday,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { When } from '../../../../../../replica/index.ts';

export interface WhenDraft {
  readonly repeat: Repeat;
  readonly day: string;
  readonly days: ReadonlyArray<Weekday>;
  readonly time: string;
}

export const REPEATS: ReadonlyArray<Repeat> = [
  'Once',
  'Every day',
  'Weekdays',
  'Every week',
];

const DAYS_AHEAD = 14;
const HALF_HOURS = 48;

const two = (count: number) => `${count}`.padStart(2, '0');

const isoDay = (at: Date) =>
  `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;

const daysAfter = (now: Date, ahead: number) =>
  new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead);

const weekdayAt = (at: Date): Weekday =>
  WEEKDAYS[(at.getDay() + 6) % 7] ?? 'Monday';

export const draftFor = (when: When, now: Date): WhenDraft => {
  const repeat = repeatFor(when);
  if (when._tag === 'Once')
    return {
      repeat,
      day: when.day,
      days: [weekdayAt(momentAt(when.day, when.time))],
      time: when.time,
    };
  return {
    repeat,
    day: isoDay(daysAfter(now, 1)),
    days: repeat === 'Every week' ? when.days : [weekdayAt(now)],
    time: when.time,
  };
};

export const whenInDraft = ({ repeat, day, days, time }: WhenDraft): When => {
  switch (repeat) {
    case 'Once':
      return { _tag: 'Once', day, time };
    case 'Every day':
      return { _tag: 'Weekly', days: WEEKDAYS, time };
    case 'Weekdays':
      return { _tag: 'Weekly', days: WEEKDAYS.slice(0, 5), time };
    case 'Every week':
      return { _tag: 'Weekly', days, time };
  }
};

const NEAR = ['Today', 'Tomorrow'];

export const dayOptions = (now: Date, chosen: string) => {
  const near = Array.from({ length: DAYS_AHEAD }, (_, ahead) => {
    const at = daysAfter(now, ahead);
    return { value: isoDay(at), label: NEAR[ahead] ?? dayLine(at) };
  });
  return near.some(({ value }) => value === chosen)
    ? near
    : [
        ...near,
        { value: chosen, label: dayLine(momentAt(chosen, '12:00')) },
      ].toSorted((one, other) => one.value.localeCompare(other.value));
};

export const timeOptions = (chosen: string) =>
  [
    ...new Set([
      ...Array.from(
        { length: HALF_HOURS },
        (_, index) =>
          `${two(Math.floor(index / 2))}:${index % 2 ? '30' : '00'}`,
      ),
      chosen,
    ]),
  ].toSorted();
