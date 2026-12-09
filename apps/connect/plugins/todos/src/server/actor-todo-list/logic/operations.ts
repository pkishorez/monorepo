import { Clock, Effect, Stream } from 'effect';
import { Plugin } from '@kestack/connect-plugin';
import type { Entity } from '@kestack/std-toolkit/core';
import type { InstanceOf, OperationsOf } from '@kestack/kabuki/types';
import { type Todo, TodoNotFound } from '../../../contract/index.ts';
import { todosTable } from '../../db/index.ts';
import type { TodoListShape } from './shared/index.ts';

type Held = InstanceOf<typeof TodoListShape>;

type Read = InstanceOf<typeof TodoListShape, 'Open' | 'Failed'>;

type Asker = Parameters<
  NonNullable<OperationsOf<typeof TodoListShape>['list']>
>[0];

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

export const everyTodo = Effect.gen(function* () {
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

const isRead = (held: Held): held is Read => held.state._tag !== 'Opening';

const todosIn = ({ state }: Read) =>
  state._tag === 'Failed'
    ? Effect.die(new Error(`The to-dos could not be read: ${state.why}`))
    : Effect.succeed(state.todos);

const opened = (self: Asker) => Effect.flatMap(self.until(isRead), todosIn);

const known = (todos: ReadonlyArray<Todo>, id: string) =>
  todos.some((todo) => todo.id === id)
    ? Effect.void
    : Effect.fail(new TodoNotFound({ id }));

export const operations = {
  list: opened,
  watch: (self) =>
    self.changes.pipe(Stream.filter(isRead), Stream.mapEffect(todosIn)),
  add: (self, { title }) =>
    Effect.gen(function* () {
      yield* opened(self);
      const todo = todoOf(
        yield* Effect.orDie(
          todosTable.todos.insert({
            id: crypto.randomUUID(),
            list: LIST,
            title,
            done: false,
            createdAt: yield* Clock.currentTimeMillis,
          }),
        ),
      );
      yield* self.send({ _tag: 'Added', todo });
      return todo;
    }),
  setDone: (self, { id, done }) =>
    Effect.gen(function* () {
      yield* known(yield* opened(self), id);
      const todo = todoOf(
        yield* Effect.orDie(
          todosTable.todos.getAndUpdate({ list: LIST, id }, { done }),
        ),
      );
      yield* self.send({ _tag: 'Marked', todo });
      return todo;
    }),
  remove: (self, { id }) =>
    Effect.gen(function* () {
      yield* known(yield* opened(self), id);
      yield* Effect.orDie(todosTable.todos.delete({ list: LIST, id }));
      yield* self.send({ _tag: 'Removed', id });
    }),
  assets: () => Effect.flatMap(Plugin.assets, (assets) => assets.list),
} satisfies OperationsOf<typeof TodoListShape>;
