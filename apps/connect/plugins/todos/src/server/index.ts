import { Effect, Layer } from 'effect';
import { Runtime } from '@kestack/kabuki';
import { ConnectServerHost, Plugin } from '@kestack/connect-plugin';
import { TodosPlugin } from '../contract/index.ts';
import { TodoList } from './actor-todo-list/index.ts';
import { todosTable } from './db/index.ts';

export default Plugin.server(
  TodosPlugin,
  Effect.gen(function* () {
    yield* Plugin.status('Opening its to-dos');
    const table = yield* Plugin.table(todosTable);
    const host = yield* ConnectServerHost;
    const runtime = yield* Runtime.scoped(TodoList, {
      layer: Layer.mergeAll(
        Layer.succeedContext(table),
        Layer.succeed(ConnectServerHost, host),
      ),
    });
    const todos = runtime.root.operations;
    return {
      api: {
        Watch: () => Plugin.answer(todos.watch()),
        Add: ({ title }) => Plugin.answer(todos.add({ title })),
        SetDone: ({ id, done }) => Plugin.answer(todos.setDone({ id, done })),
        Remove: ({ id }) => Plugin.answer(todos.remove({ id })),
        Assets: () => Plugin.answer(todos.assets()),
      },
      tools: {
        list_todos: () =>
          Plugin.answer(Effect.map(todos.list(), (all) => ({ todos: all }))),
        add_todo: ({ title }) => Plugin.answer(todos.add({ title })),
        complete_todo: ({ id }) =>
          Plugin.answer(todos.setDone({ id, done: true })),
        reopen_todo: ({ id }) =>
          Plugin.answer(todos.setDone({ id, done: false })),
        remove_todo: ({ id }) =>
          Plugin.answer(Effect.as(todos.remove({ id }), { removed: id })),
      },
    };
  }),
  { tables: [todosTable] },
);
