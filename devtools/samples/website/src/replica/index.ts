import { Effect, Layer, Schema, Stream } from 'effect';
import { Replica, Sync } from '@kestack/replica-toolkit';
import { TodosClient } from '../../../todos/client/index.ts';
import { Todo } from '../../../todos/contract/index.ts';

const RootGroup = Replica.root();

export const AccountGroup = RootGroup.child('account');

const Todos = Replica.collection('todos', {
  group: AccountGroup,
  schema: Todo,
  id: 'id',
  sync: () =>
    Sync.snapshot({
      subscribe: () =>
        Stream.unwrap(Effect.map(TodosClient, ({ watch }) => watch)),
    }),
});

export const MyTodos = Replica.query('MyTodos', {
  requires: { todos: Todos },
  args: Schema.Struct({ account: Schema.String }),
  query:
    ({ account }, { todos }) =>
    (q) =>
      q
        .from({ todo: todos.at({ account }) })
        .orderBy(({ todo }) => todo.addedAt),
});

export const AboutTodos = Replica.single('about', {
  group: RootGroup,
  schema: Schema.Struct({ words: Schema.String }),
  fetch: () =>
    Effect.flatMap(TodosClient, ({ about }) =>
      Effect.map(about, (words) => ({ words })),
    ),
});

export const replicaLayer = Layer.merge(Todos.layer, AboutTodos.layer);
