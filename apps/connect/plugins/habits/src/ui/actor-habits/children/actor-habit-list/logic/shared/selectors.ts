import type { InstanceOf } from '@kestack/kabuki/types';
import {
  currentStreak,
  type Habit,
  lastDays,
} from '@kestack/connect-plugin-habits/api';
import { inARow } from '../../../../logic/shared/index.ts';
import type { HabitListShape, MarkArgs } from './shape.ts';

type Data = InstanceOf<typeof HabitListShape>;

const SHOWN = 14;

export const flipKey = (id: string, day: string) => `${id}/${day}`;

export const liveFlips = ({ model, props }: Data) =>
  Object.fromEntries(
    Object.entries(model.flips).filter(
      ([, flip]) => !flip.settled || flip.count === props.count,
    ),
  );

export const isDone = (data: Data, habit: Habit, day: string) =>
  liveFlips(data)[flipKey(habit.id, day)]?.done ?? habit.days.includes(day);

export const shownDays = ({ props }: Data) => lastDays(props.today, SHOWN);

export const captionOf = (data: Data, habit: Habit) => {
  const days = shownDays(data);
  const done = days.filter((day) => isDone(data, habit, day));
  const streak = currentStreak(
    [...habit.days.filter((day) => !days.includes(day)), ...done],
    data.props.today,
  );
  if (streak === 0) return 'No streak yet';
  return isDone(data, habit, data.props.today)
    ? inARow(streak)
    : `${inARow(streak)}, today still to do`;
};

export const cheerOf = (
  { name, day, done, today }: typeof MarkArgs.Type,
  days: ReadonlyArray<string>,
) => {
  const streak = currentStreak(days, today);
  return done && day === today && streak > 0 && streak % 7 === 0
    ? `${name}: ${inARow(streak)}`
    : null;
};
