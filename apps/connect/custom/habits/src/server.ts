import { Effect } from 'effect';
import { Plugin } from '@kestack/connect/plugin';
import { currentStreak, doneIn } from './habits/days.ts';
import { habitsTable, openHabits } from './habits/index.ts';
import { HabitsPlugin } from './plugin.ts';

const WINDOW = 30;

export default Plugin.server(
  HabitsPlugin,
  Effect.gen(function* () {
    yield* Plugin.starting('opening its habits');
    const table = yield* Plugin.table(habitsTable);
    const habits = yield* openHabits.pipe(Effect.provideContext(table));
    return {
      api: {
        Watch: () => habits.watch,
        Add: ({ name }) => habits.add(name),
        Rename: ({ id, name }) => habits.rename(id, name),
        Mark: ({ id, day, done }) => habits.mark(id, day, done),
        Remove: ({ id }) => habits.remove(id),
      },
      tools: {
        list_habits: ({ today }) =>
          Effect.map(habits.list, (all) => ({
            habits: all.map(({ id, name, days }) => ({
              id,
              name,
              streak: currentStreak(days, today),
              days: doneIn(days, today, WINDOW),
            })),
          })),
        mark_habit: ({ id, day, done }) => habits.mark(id, day, done),
        add_habit: ({ name }) => habits.add(name),
        remove_habit: ({ id }) => Effect.as(habits.remove(id), { removed: id }),
      },
    };
  }),
);
