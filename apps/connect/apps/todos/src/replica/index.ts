import { Effect, Layer, Schema, Stream } from 'effect';
import { keepSubscribed } from '@kestack/connect-sdk/ui';
import type { AppServerConnection } from '@kestack/connect-sdk/ui';
import { Replica, Sync } from '@kestack/replica-toolkit';
import { stdEntity, stdRow } from '@kestack/replica-toolkit/std-toolkit';
import type { StdRow } from '@kestack/replica-toolkit/std-toolkit';
import { Todo } from '../server/rpc/todos/contract/index.ts';
import { TodosServer } from '../services/todos-server/contract/index.ts';

type TodoRow = StdRow<Todo>;

export const Todos = Replica.collection('todos', {
  ...stdEntity(Todo),
  sync: () =>
    Sync.oldToNew<TodoRow, TodosServer | AppServerConnection>({
      fetch: ({ after }) =>
        Effect.flatMap(TodosServer, (server) =>
          server.TodosAfter({ after: after?._u ?? null }),
        ).pipe(Effect.map((todos) => todos.map(stdRow))),
      subscribe: ({ after }) =>
        keepSubscribed(() =>
          Stream.unwrap(
            Effect.map(TodosServer, (server) =>
              server.Todos({ after: after?._u ?? null }),
            ),
          ),
        ).pipe(Stream.map((todos) => todos.map(stdRow))),
    }),
});

export const TodoList = Replica.query('TodoList', {
  requires: { todos: Todos },
  args: Schema.Struct({}),
  query:
    (_, { todos }) =>
    (q) =>
      q
        .from({ todo: todos.at({}) })
        .orderBy(({ todo }) => todo.createdAt, 'asc'),
});

export const AddTodo = Replica.mutation('AddTodo', {
  requires: { todos: Todos },
  args: Schema.Struct({
    todoId: Schema.String,
    title: Schema.String,
    createdAt: Schema.String,
  }),
  optimistic: (todo, { todos }) => {
    todos
      .at({})
      .insert({ ...todo, list: 'inbox', done: false, _u: '', _d: false });
  },
  run: (todo) => Effect.flatMap(TodosServer, (server) => server.AddTodo(todo)),
  commit: (saved, _, { todos }) => {
    todos.at({}).upsert([stdRow(saved)]);
  },
});

export const SetDone = Replica.mutation('SetDone', {
  requires: { todos: Todos },
  args: Schema.Struct({ todoId: Schema.String, done: Schema.Boolean }),
  optimistic: ({ todoId, done }, { todos }) => {
    todos.at({}).update(todoId, (draft) => {
      draft.done = done;
    });
  },
  run: (change) =>
    Effect.flatMap(TodosServer, (server) => server.UpdateTodo(change)),
  commit: (saved, _, { todos }) => {
    todos.at({}).upsert([stdRow(saved)]);
  },
});

export const DeleteTodo = Replica.mutation('DeleteTodo', {
  requires: { todos: Todos },
  args: Schema.Struct({ todoId: Schema.String }),
  optimistic: ({ todoId }, { todos }) => {
    todos.at({}).delete(todoId);
  },
  run: (todo) =>
    Effect.flatMap(TodosServer, (server) => server.DeleteTodo(todo)),
  commit: (deleted, _, { todos }) => {
    todos.at({}).upsert([stdRow(deleted)]);
  },
});

export const replicaLayer = Layer.mergeAll(Todos.layer);

export type { TodoRow };
