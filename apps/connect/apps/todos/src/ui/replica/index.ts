import { appReplica } from '@kestack/connect-sdk/ui';
import { INBOX, TodosContract } from '../../server/rpc/todos/contract/index.ts';

const app = appReplica(TodosContract);

const Todos = app.collection('Todos');

export const TodoList = Todos.all;

export const AddTodo = app.mutation('AddTodo', {
  changes: Todos,
  optimistic: ({ todoId, title, createdAt }, todos) =>
    todos.insert({ todoId, title, createdAt, list: INBOX, done: false }),
});

export const UpdateTodo = app.mutation('UpdateTodo', {
  changes: Todos,
  optimistic: ({ todoId, title, done }, todos) =>
    todos.update(todoId, (todo) => {
      todo.title = title ?? todo.title;
      todo.done = done ?? todo.done;
    }),
});

export const DeleteTodo = app.mutation('DeleteTodo', {
  changes: Todos,
  optimistic: ({ todoId }, todos) => todos.delete(todoId),
});

export const replicaLayer = Todos.layer;
