import { Effect, Stream, Struct } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import type { Principal } from '@kestack/auth-toolkit';
import type { Todo } from '../../contract/index.ts';
import { todosTable } from './table.ts';

export { todosTable };

const { todos } = todosTable.entities;

const MOST = 1000;

const appOf = (principal: Principal) =>
  principal.kind === 'token'
    ? new URL(principal.client.id).host
    : (principal.app ?? 'website');

const listOf = (owner: string) =>
  todos
    .query(
      'primary',
      { pk: { owner }, '>=': null },
      { excludeDeleted: true, limit: MOST },
    )
    .pipe(
      Effect.map(({ items }) =>
        items
          .map(({ value }): Todo => Struct.omit(value, ['owner']))
          .toSorted((one, other) => one.addedAt.localeCompare(other.addedAt)),
      ),
      Effect.orDie,
    );

export const list = Effect.flatMap(Authz.User, ({ user }) => listOf(user.id));

export const watch = Stream.unwrap(
  Effect.map(Authz.User, ({ user }) =>
    todos.subscribe({ owner: user.id }).pipe(
      Stream.map(() => 'changed'),
      Stream.merge(Stream.succeed('opened')),
      Stream.mapEffect(() => listOf(user.id)),
    ),
  ),
);

export const add = ({ title }: { readonly title: string }) =>
  Effect.gen(function* () {
    const principal = yield* Authz.User;
    const todo: Todo = {
      id: crypto.randomUUID(),
      title,
      addedWith: appOf(principal),
      addedAt: new Date().toISOString(),
    };
    yield* todos.insert({ ...todo, owner: principal.user.id });
    return todo;
  }).pipe(Effect.catchTag('DatabaseError', Effect.die));

export const removeAll = Effect.gen(function* () {
  const { user } = yield* Authz.User;
  for (const { id } of yield* listOf(user.id))
    yield* todos.delete({ owner: user.id, id });
}).pipe(Effect.catchTag('DatabaseError', Effect.die));
