import { Clock, Context, Effect, Layer, Stream, SubscriptionRef } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import { Plugin } from '@kestack/connect-plugin/server';
import { type Todo, TodoNotFound } from './actions.ts';
import { TodosPlugin } from './plugin.ts';
import { todosTable } from './tables.ts';

const LIST = 'todos';

type Stored = Entity<{
  readonly id: string;
  readonly list: string;
  readonly title: string;
  readonly done: boolean;
  readonly createdAt: number;
}>;

const todoOf = ({ value }: Stored): Todo => ({
  id: value.id,
  title: value.title,
  done: value.done,
  createdAt: value.createdAt,
});

const newestFirst = (todos: ReadonlyArray<Todo>) =>
  [...todos].sort((a, b) => b.createdAt - a.createdAt);

const everyTodo = Effect.gen(function* () {
  const found: Array<Stored> = [];
  let after: Stored | undefined;
  while (true) {
    const { items, hasMore } = yield* todosTable.entities.todos.query(
      'primary',
      { pk: { list: LIST }, '>=': null },
      after === undefined ? {} : { after },
    );
    found.push(...items);
    after = items.at(-1);
    if (!hasMore || after === undefined) break;
  }
  return newestFirst(found.filter(({ meta }) => meta._d !== true).map(todoOf));
});

class TodoList extends Context.Service<
  TodoList,
  SubscriptionRef.SubscriptionRef<ReadonlyArray<Todo>>
>()('Todos/server/TodoList') {}

const opened = Layer.effect(
  TodoList,
  Effect.gen(function* () {
    yield* Plugin.status('Opening its to-dos');
    return yield* SubscriptionRef.make<ReadonlyArray<Todo>>(
      yield* Effect.orDie(everyTodo),
    );
  }),
);

const known = (id: string) =>
  Effect.flatMap(TodoList, (list) =>
    Effect.flatMap(SubscriptionRef.get(list), (todos) =>
      todos.some((todo) => todo.id === id)
        ? Effect.void
        : Effect.fail(new TodoNotFound({ id })),
    ),
  );

const change = (edit: (todos: ReadonlyArray<Todo>) => ReadonlyArray<Todo>) =>
  Effect.flatMap(TodoList, (list) => SubscriptionRef.update(list, edit));

const remove = (id: string) =>
  Effect.gen(function* () {
    yield* Effect.orDie(todosTable.entities.todos.delete({ list: LIST, id }));
    yield* change((todos) => todos.filter((todo) => todo.id !== id));
  });

export default Plugin.server(TodosPlugin, {
  layer: opened,
  handlers: {
    list_todos: () =>
      Effect.map(
        Effect.flatMap(TodoList, (list) => SubscriptionRef.get(list)),
        (todos) => ({
          todos,
        }),
      ),
    add_todo: ({ title }) =>
      Effect.gen(function* () {
        const todo = todoOf(
          yield* Effect.orDie(
            todosTable.entities.todos.insert({
              id: crypto.randomUUID(),
              list: LIST,
              title,
              done: false,
              createdAt: yield* Clock.currentTimeMillis,
            }),
          ),
        );
        yield* change((todos) => newestFirst([todo, ...todos]));
        return todo;
      }),
    set_done: ({ id, done }) =>
      Effect.gen(function* () {
        yield* known(id);
        const todo = todoOf(
          yield* Effect.orDie(
            todosTable.entities.todos.getAndUpdate(
              { list: LIST, id },
              { done },
            ),
          ),
        );
        yield* change((todos) =>
          todos.map((each) => (each.id === id ? todo : each)),
        );
        return todo;
      }),
    remove_todo: ({ id }) =>
      Effect.gen(function* () {
        yield* known(id);
        yield* remove(id);
        return { removed: id };
      }),
    clear_done: () =>
      Effect.gen(function* () {
        const done = (yield* Effect.flatMap(TodoList, (list) =>
          SubscriptionRef.get(list),
        )).filter((todo) => todo.done);
        yield* Effect.forEach(done, (todo) => remove(todo.id), {
          discard: true,
        });
        return { cleared: done.length };
      }),
    watch: () =>
      Stream.unwrap(
        Effect.map(TodoList, (list) => SubscriptionRef.changes(list)),
      ),
  },
});
