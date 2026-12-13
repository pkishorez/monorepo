import { Clock, Effect } from 'effect';
import type { OperationsOf, SelfOf } from '@kestack/kabuki/types';
import { type Todo, TodoNotFound } from '../../../actions.ts';
import type { TodosShape } from './shared/index.ts';

type Self = SelfOf<typeof TodosShape>;

type Held = Effect.Success<Self['get']>;

const broken = (held: Held) =>
  held.state._tag === 'Broken'
    ? Effect.die(new Error(held.state.why))
    : Effect.void;

const opened = (self: Self) =>
  Effect.tap(
    self.until((held) => held.state._tag !== 'Recovering'),
    broken,
  ).pipe(Effect.map((held) => held.model.todos));

const kept = (self: Self, landed: (todos: ReadonlyArray<Todo>) => boolean) =>
  Effect.gen(function* () {
    const { model } = yield* Effect.tap(
      self.until(
        (held) => landed(held.model.todos) || held.state._tag === 'Broken',
      ),
      broken,
    );
    yield* Effect.tap(
      self.until(
        (held) =>
          held.model.kept >= model.version || held.state._tag === 'Broken',
      ),
      broken,
    );
  });

const has = (id: string) => (todos: ReadonlyArray<Todo>) =>
  todos.some((todo) => todo.id === id);

export const operations = {
  add: (self, { title }) =>
    Effect.gen(function* () {
      yield* opened(self);
      const todo = {
        id: crypto.randomUUID(),
        title,
        done: false,
        createdAt: yield* Clock.currentTimeMillis,
      };
      yield* self.send({ _tag: 'Added', todo });
      yield* kept(self, has(todo.id));
      return todo;
    }),
  mark: (self, { id, done }) =>
    Effect.gen(function* () {
      const todo = (yield* opened(self)).find((each) => each.id === id);
      if (todo === undefined) return yield* new TodoNotFound({ id });
      yield* self.send({ _tag: 'Marked', id, done });
      yield* kept(
        self,
        (todos) =>
          !has(id)(todos) ||
          todos.some((each) => each.id === id && each.done === done),
      );
      return { ...todo, done };
    }),
  remove: (self, { id }) =>
    Effect.gen(function* () {
      if (!has(id)(yield* opened(self))) return yield* new TodoNotFound({ id });
      yield* self.send({ _tag: 'Removed', ids: [id] });
      yield* kept(self, (todos) => !has(id)(todos));
      return id;
    }),
  clear: (self) =>
    Effect.gen(function* () {
      const done = (yield* opened(self))
        .filter((todo) => todo.done)
        .map(({ id }) => id);
      yield* self.send({ _tag: 'Removed', ids: done });
      yield* kept(self, (todos) => !done.some((id) => has(id)(todos)));
      return done.length;
    }),
} satisfies OperationsOf<typeof TodosShape>;
