import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { Habit } from '../../../contract/index.ts';
import type { HabitsShape } from './shared/index.ts';

const inOrder = (habits: ReadonlyArray<Habit>): ReadonlyArray<Habit> =>
  [...habits].sort(
    (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id),
  );

const marked = (
  days: ReadonlyArray<string>,
  day: string,
  done: boolean,
): ReadonlyArray<string> =>
  done
    ? [...new Set([...days, day])].sort()
    : days.filter((each) => each !== day);

export const init: InitOf<typeof HabitsShape> = () => ({
  model: { habits: [] },
  state: { _tag: 'Opening' },
});

export const whileOpening: UpdatesOf<typeof HabitsShape, 'Opening'> = {
  Opened: ({ habits }) => ({
    model: { habits: inOrder(habits) },
    state: { _tag: 'Open' },
  }),
  OpenFailed: ({ why }) => ({ state: { _tag: 'Failed', why } }),
};

export const whileOpen: UpdatesOf<typeof HabitsShape, 'Open'> = {
  Added: ({ habit }, { model }) => ({
    model: { habits: inOrder([...model.habits, habit]) },
  }),
  Renamed: ({ id, name }, { model }) => ({
    model: {
      habits: model.habits.map((habit) =>
        habit.id === id ? { ...habit, name } : habit,
      ),
    },
  }),
  Marked: ({ id, day, done }, { model }) => ({
    model: {
      habits: model.habits.map((habit) =>
        habit.id === id
          ? { ...habit, days: marked(habit.days, day, done) }
          : habit,
      ),
    },
  }),
  Removed: ({ id }, { model }) => ({
    model: { habits: model.habits.filter((habit) => habit.id !== id) },
  }),
};
