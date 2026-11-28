import { Effect, Layer } from 'effect';
import { McpServer } from 'effect/ai';
import { Todos } from '../../../services/todos/contract/index.js';
import { TodosTools } from '../contract/index.js';

const handlers = TodosTools.toLayer(
  Effect.map(Todos, (todos) => ({
    list_todos: () => Effect.map(todos.list, (all) => ({ todos: all })),
    add_todo: ({ title }) => todos.add(title),
    complete_todo: ({ id }) => todos.setDone(id, true),
    reopen_todo: ({ id }) => todos.setDone(id, false),
    remove_todo: ({ id }) => Effect.as(todos.remove(id), { removed: id }),
  })),
);

export const todosTools = McpServer.toolkit(TodosTools).pipe(
  Layer.provide(handlers),
);
