import type { InstanceOf } from '@kestack/kabuki/types';
import {
  currentStreak,
  type Habit,
  longestStreak,
  weeksEnding,
} from '@kestack/connect-plugin-habits/api';
import { monthName } from '../../../../logic/shared/index.ts';
import type { HabitScreenShape } from './shape.ts';

type Data = InstanceOf<typeof HabitScreenShape>;

export const WEEKS = 12;

export const numbersOf = (habit: Habit, today: string) => [
  { label: 'Current streak', value: currentStreak(habit.days, today) },
  { label: 'Longest streak', value: longestStreak(habit.days) },
  { label: 'Total days', value: habit.days.length },
];

const monthsOf = (weeks: ReadonlyArray<ReadonlyArray<string>>) =>
  weeks.map((week, index) => {
    const starts = week.find((day) => day.endsWith('-01'));
    if (index === 0) {
      const next = weeks.findIndex(
        (later, at) => at > 0 && later.some((day) => day.endsWith('-01')),
      );
      return next === -1 || next > 2 ? monthName(week[0]!) : null;
    }
    return starts === undefined ? null : monthName(starts);
  });

export const heatmapOf = (habit: Habit, today: string) => {
  const weeks = weeksEnding(today, WEEKS);
  const first = weeks[0]![0]!;
  return {
    weeks,
    months: monthsOf(weeks),
    done: new Set(habit.days),
    count: habit.days.filter((day) => day >= first && day <= today).length,
  };
};

export const renamedOf = ({ model, props }: Data) => {
  if (model.editing === null || props.habit === null) return null;
  const name = model.editing.trim();
  return name === '' || name === props.habit.name ? null : name;
};
