import { Layer, Schema } from 'effect';
import { appServer } from '@kestack/connect-sdk/ui';
import { Replica } from '@kestack/replica-toolkit';
import { stdEntity, stdRow } from '@kestack/replica-toolkit/std-toolkit';
import {
  INBOX,
  Refused,
  Todo,
  TodosContract,
} from '../../server/rpc/todos/contract/index.ts';

const todosServer = appServer(TodosContract);

export const Todos = Replica.collection('todos', {
  ...stdEntity(Todo),
  ...todosServer.rows({
    after: (server, after) => server.TodosAfter({ after }),
    live: (server, after) => server.Todos({ after }),
  }),
});

export const TodoList = Replica.query('TodoList', {
  requires: { todos: Todos },
  args: Schema.Struct({ computerId: Schema.String }),
  query:
    ({ computerId }, { todos }) =>
    (q) =>
      q.from({ todo: todos.at({ computerId }) }),
});

export const AddTodo = Replica.mutation('AddTodo', {
  requires: { todos: Todos },
  args: Schema.Struct({
    computerId: Schema.String,
    todoId: Schema.String,
    title: Schema.String,
    createdAt: Schema.String,
  }),
  error: Refused,
  optimistic: ({ computerId, ...todo }, { todos }) => {
    todos
      .at({ computerId })
      .insert({ ...todo, list: INBOX, done: false, _u: '', _d: false });
  },
  run: ({ computerId, ...todo }) =>
    todosServer.ask(computerId, (server) => server.AddTodo(todo)),
  commit: (saved, { computerId }, { todos }) => {
    todos.at({ computerId }).upsert([stdRow(saved)]);
  },
});

export const SetDone = Replica.mutation('SetDone', {
  requires: { todos: Todos },
  args: Schema.Struct({
    computerId: Schema.String,
    todoId: Schema.String,
    done: Schema.Boolean,
  }),
  error: Refused,
  optimistic: ({ computerId, todoId, done }, { todos }) => {
    todos.at({ computerId }).update(todoId, (draft) => {
      draft.done = done;
    });
  },
  run: ({ computerId, ...change }) =>
    todosServer.ask(computerId, (server) => server.UpdateTodo(change)),
  commit: (saved, { computerId }, { todos }) => {
    todos.at({ computerId }).upsert([stdRow(saved)]);
  },
});

export const DeleteTodo = Replica.mutation('DeleteTodo', {
  requires: { todos: Todos },
  args: Schema.Struct({ computerId: Schema.String, todoId: Schema.String }),
  error: Refused,
  optimistic: ({ computerId, todoId }, { todos }) => {
    todos.at({ computerId }).delete(todoId);
  },
  run: ({ computerId, todoId }) =>
    todosServer.ask(computerId, (server) => server.DeleteTodo({ todoId })),
  commit: (deleted, { computerId }, { todos }) => {
    todos.at({ computerId }).upsert([stdRow(deleted)]);
  },
});

export const replicaLayer = Layer.mergeAll(Todos.layer);
