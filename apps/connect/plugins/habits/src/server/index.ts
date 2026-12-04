import { Effect, Layer } from 'effect';
import { Runtime } from '@kestack/kabuki';
import { Plugin } from '@kestack/connect-plugin';
import { HabitsPlugin } from '../contract/index.ts';
import { Habits } from './actor-habits/index.ts';
import { habitsTable } from './db/index.ts';

export default Plugin.server(
  HabitsPlugin,
  Effect.gen(function* () {
    yield* Plugin.status('Opening its habits');
    const table = yield* Plugin.table(habitsTable);
    const runtime = yield* Runtime.scoped(Habits, {
      layer: Layer.succeedContext(table),
    });
    const habits = runtime.root.operations;
    return {
      api: {
        Watch: () => Plugin.answer(habits.watch()),
        Add: (args) => Plugin.answer(habits.add(args)),
        Rename: (args) => Plugin.answer(habits.rename(args)),
        Mark: (args) => Plugin.answer(habits.mark(args)),
        Remove: (args) => Plugin.answer(habits.remove(args)),
      },
      tools: {
        list_habits: (args) =>
          Plugin.answer(
            Effect.map(habits.list(args), (all) => ({ habits: all })),
          ),
        mark_habit: (args) => Plugin.answer(habits.mark(args)),
        add_habit: (args) => Plugin.answer(habits.add(args)),
        remove_habit: (args) =>
          Plugin.answer(Effect.as(habits.remove(args), { removed: args.id })),
      },
    };
  }),
);
