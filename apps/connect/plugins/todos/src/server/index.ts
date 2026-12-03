import { Context, Effect, Layer } from 'effect';
import { Plugin } from '@kestack/connect-plugin';
import { TodosPlugin } from '../plugin.ts';
import { todosTable } from './db/index.ts';
import { Todos } from './services/todos/contract/index.ts';
import { TodosReal } from './services/todos/real/index.ts';

export default Plugin.server(
  TodosPlugin,
  Effect.gen(function* () {
    yield* Plugin.status('Opening its to-dos');
    const table = yield* Plugin.table(todosTable);
    const services = yield* Layer.build(
      TodosReal.pipe(Layer.provide(Layer.succeedContext(table))),
    );
    const todos = Context.get(services, Todos);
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
