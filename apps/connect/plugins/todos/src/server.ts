import { Effect } from 'effect';
import { Plugin } from '@kestack/connect/plugin';
import { TodosPlugin } from './plugin.ts';
import { openTodos, todosTable } from './todos/index.ts';

export default Plugin.server(
  TodosPlugin,
  Effect.gen(function* () {
    yield* Plugin.starting('opening its to-dos');
    const table = yield* Plugin.table(todosTable);
    const todos = yield* openTodos.pipe(Effect.provideContext(table));
    const assets = yield* Plugin.assets;
    return {
      api: {
        Watch: () => todos.watch,
        Add: ({ title }) => todos.add(title),
        SetDone: ({ id, done }) => todos.setDone(id, done),
        Remove: ({ id }) => todos.remove(id),
        Assets: () => assets.list,
      },
      tools: {
        list_todos: () => Effect.map(todos.list, (all) => ({ todos: all })),
        add_todo: ({ title }) => todos.add(title),
        complete_todo: ({ id }) => todos.setDone(id, true),
        reopen_todo: ({ id }) => todos.setDone(id, false),
        remove_todo: ({ id }) => Effect.as(todos.remove(id), { removed: id }),
      },
    };
  }),
);
