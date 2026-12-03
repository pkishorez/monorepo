import { Clock, Effect, Layer, PubSub, Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import { DatabaseError } from '@kestack/std-toolkit/db';
import { type Todo, TodoNotFound } from '../../../../plugin.ts';
import { type TodosTable as Table, todosTable } from '../../../db/index.ts';
import { Todos } from '../contract/index.ts';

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

const everyTodo = Effect.gen(function* () {
  const found: Array<Stored> = [];
  let after: Stored | undefined;
  while (true) {
    const { items, hasMore } = yield* todosTable.todos.query(
      'primary',
      { pk: { list: LIST }, '>=': null },
      after === undefined ? {} : { after },
    );
    found.push(...items);
    after = items.at(-1);
    if (!hasMore || after === undefined) break;
  }
  return found
    .filter(({ meta }) => meta._d !== true)
    .map(todoOf)
    .sort((a, b) => b.createdAt - a.createdAt);
});

const live = (id: string) =>
  Effect.flatMap(todosTable.todos.get({ list: LIST, id }), (found) =>
    found === null || found.meta._d === true
      ? Effect.fail(new TodoNotFound({ id }))
      : Effect.succeed(found),
  );

const open = Effect.gen(function* () {
  const table = yield* Effect.context<Table>();
  const changed = yield* PubSub.unbounded<void>();
  const over = <A, E>(
    effect: Effect.Effect<A, E | DatabaseError, Table>,
  ): Effect.Effect<A, Exclude<E, DatabaseError>> =>
    effect.pipe(
      Effect.provideContext(table),
      Effect.catchIf(
        (error): error is DatabaseError => error instanceof DatabaseError,
        Effect.die,
      ),
    ) as Effect.Effect<A, Exclude<E, DatabaseError>>;
  const told = <A, E>(effect: Effect.Effect<A, E | DatabaseError, Table>) =>
    Effect.tap(over(effect), () => PubSub.publish(changed, undefined));
  const list = over(everyTodo);
  return Todos.of({
    list,
    add: (title: string) =>
      told(
        Effect.gen(function* () {
          const written = yield* todosTable.todos.insert({
            id: crypto.randomUUID(),
            list: LIST,
            title,
            done: false,
            createdAt: yield* Clock.currentTimeMillis,
          });
          return todoOf(written);
        }),
      ),
    setDone: (id: string, done: boolean) =>
      told(
        Effect.gen(function* () {
          yield* live(id);
          return todoOf(
            yield* todosTable.todos.getAndUpdate({ list: LIST, id }, { done }),
          );
        }),
      ),
    remove: (id: string) =>
      told(
        Effect.gen(function* () {
          yield* live(id);
          yield* todosTable.todos.delete({ list: LIST, id });
        }),
      ),
    watch: Stream.unwrap(
      Effect.map(PubSub.subscribe(changed), (subscription) =>
        Stream.concat(
          Stream.succeed(undefined),
          Stream.fromSubscription(subscription),
        ).pipe(Stream.mapEffect(() => list)),
      ),
    ),
  });
});

export const TodosReal = Layer.effect(Todos, open);
