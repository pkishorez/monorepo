import { Layer } from 'effect';
import { appReplica } from '@kestack/connect-sdk/ui';
import { Replica } from '@kestack/replica-toolkit';
import { INBOX, TodosContract } from '../../server/rpc/todos/contract/index.ts';

const app = appReplica(TodosContract);

const Todos = app.collection('Todos');

export const TodoList = Todos.all;

export const AddTodo = app.offlineMutation('AddTodo', {
  changes: Todos,
  optimistic: ({ todoId, title, done, createdAt }, todos) =>
    todos.insert({ todoId, title, createdAt, done, list: INBOX }),
});

export const UpdateTodo = app.offlineMutation('UpdateTodo', {
  changes: Todos,
  optimistic: ({ todoId, title, done }, todos) =>
    todos.update(todoId, (todo) => {
      todo.title = title ?? todo.title;
      todo.done = done ?? todo.done;
    }),
});

export const DeleteTodo = app.offlineMutation('DeleteTodo', {
  changes: Todos,
  optimistic: ({ todoId }, todos) => todos.delete(todoId),
});

const CHANGES = [AddTodo, UpdateTodo, DeleteTodo] as const;

export const TodoChanges = Replica.transactions(CHANGES);

export const replicaLayer = Replica.outbox(CHANGES).pipe(
  Layer.provideMerge(Todos.layer),
);
