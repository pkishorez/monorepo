import { Effect } from 'effect';
import { Todos } from '../../../services/todos/contract/index.js';
import { TodosApi } from '../contract/index.js';

export const todosHandlers = TodosApi.toLayer(
  Effect.map(Todos, (todos) => ({
    Watch: () => todos.watch,
    Add: ({ title }) => todos.add(title),
    SetDone: ({ id, done }) => todos.setDone(id, done),
    Remove: ({ id }) => todos.remove(id),
  })),
);
