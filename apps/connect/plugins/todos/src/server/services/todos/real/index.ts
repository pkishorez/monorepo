import { Clock, Effect, Layer, PubSub, Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import { DatabaseError, type StdTableService } from '@kestack/std-toolkit/db';
import { Plugin } from '@kestack/connect/plugin';
import { type Todo, TodoNotFound } from '../../../rpc/todos/contract/index.js';
import { Todos } from '../contract/index.js';
import { LIST, todoRecords, todosTable } from './table.js';

export { todosTable } from './table.js';

type Table = StdTableService<'todos'>;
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
    const { items, hasMore } = yield* todoRecords.query(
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
  Effect.flatMap(todoRecords.get({ list: LIST, id }), (found) =>
    found === null || found.meta._d === true
      ? Effect.fail(new TodoNotFound({ id }))
      : Effect.succeed(found),
  );

const make = Effect.gen(function* () {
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
  const told = <A, E>(effect: Effect.Effect<A, E>) =>
    Effect.tap(effect, () => PubSub.publish(changed, undefined));
  const list = over(everyTodo);
  return Todos.of({
    list,
    add: (title) =>
      told(
        over(
          Effect.gen(function* () {
            const written = yield* todoRecords.insert({
              id: crypto.randomUUID(),
              list: LIST,
              title,
              done: false,
              createdAt: yield* Clock.currentTimeMillis,
            });
            return todoOf(written);
          }),
        ),
      ),
    setDone: (id, done) =>
      told(
        over(
          Effect.gen(function* () {
            yield* live(id);
            return todoOf(
              yield* todoRecords.getAndUpdate({ list: LIST, id }, () => ({
                done,
              })),
            );
          }),
        ),
      ),
    remove: (id) =>
      told(
        over(
          Effect.gen(function* () {
            yield* live(id);
            yield* todoRecords.delete({ list: LIST, id });
          }),
        ),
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

export const todosOver = <E, R>(table: Layer.Layer<Table, E, R>) =>
  Layer.effect(Todos, make).pipe(Layer.provide(table));

export const todosLive = todosOver(
  Layer.unwrap(
    Effect.as(Plugin.step('opening database'), Plugin.table(todosTable)),
  ),
);
