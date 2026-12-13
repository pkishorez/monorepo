import { Effect, Layer } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type { Todo } from '../../../../actions.ts';
import { todosTable } from '../../../../tables.ts';
import { Shelf, ShelfFailed } from '../contract/index.ts';

const LIST = 'todos';

type Stored = Entity<Todo & { readonly list: string }>;

const todoOf = ({ value }: Stored): Todo => ({
  id: value.id,
  title: value.title,
  done: value.done,
  createdAt: value.createdAt,
});

const every = Effect.gen(function* () {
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
  return found.filter(({ meta }) => meta._d !== true).map(todoOf);
});

const written = (before: ReadonlyArray<Todo>, after: ReadonlyArray<Todo>) =>
  Effect.gen(function* () {
    const { todos } = todosTable.entities;
    const was = new Map(before.map((todo) => [todo.id, todo]));
    const now = new Set(after.map(({ id }) => id));
    for (const todo of after) {
      const old = was.get(todo.id);
      if (old === todo) continue;
      if (old === undefined) yield* todos.insert({ ...todo, list: LIST });
      else yield* todos.getAndUpdate({ list: LIST, id: todo.id }, todo);
    }
    for (const { id } of before)
      if (!now.has(id)) yield* todos.delete({ list: LIST, id });
  });

const failedAs =
  (what: string) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    Effect.mapError(
      effect,
      (error) =>
        new ShelfFailed({
          why: `${what}: ${error instanceof Error ? error.message : String(error)}`,
        }),
    );

export const shelf = Layer.effect(
  Shelf,
  Effect.map(Effect.context<Effect.Services<typeof every>>(), (context) => ({
    load: every.pipe(
      failedAs('The to-dos could not be read'),
      Effect.provideContext(context),
    ),
    write: (before: ReadonlyArray<Todo>, after: ReadonlyArray<Todo>) =>
      written(before, after).pipe(
        failedAs('The to-dos could not be kept'),
        Effect.provideContext(context),
      ),
  })),
);
