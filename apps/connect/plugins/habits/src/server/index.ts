import { Context, Effect, Layer } from 'effect';
import { Plugin } from '@kestack/connect-plugin';
import { HabitsPlugin } from '../plugin.ts';
import { habitsTable } from './db/index.ts';
import { Habits } from './services/habits/contract/index.ts';
import { HabitsReal } from './services/habits/real/index.ts';

export default Plugin.server(
  HabitsPlugin,
  Effect.gen(function* () {
    yield* Plugin.status('Opening its habits');
    const table = yield* Plugin.table(habitsTable);
    const services = yield* Layer.build(
      HabitsReal.pipe(Layer.provide(Layer.succeedContext(table))),
    );
    const habits = Context.get(services, Habits);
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
          Effect.map(habits.listed(today), (all) => ({ habits: all })),
        mark_habit: ({ id, day, done }) => habits.mark(id, day, done),
        add_habit: ({ name }) => habits.add(name),
        remove_habit: ({ id }) => Effect.as(habits.remove(id), { removed: id }),
      },
    };
  }),
);
