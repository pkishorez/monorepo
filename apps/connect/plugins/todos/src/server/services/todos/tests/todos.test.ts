import { Effect, Fiber, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { Todos } from '../contract/index.js';
import { todosOver, todosTable } from '../real/index.js';

const run = <A, E>(effect: Effect.Effect<A, E, Todos>) =>
  Effect.runPromise(
    effect.pipe(
      Effect.provide(todosOver(Memory.make(todosTable).layer)),
      Effect.scoped,
    ) as Effect.Effect<A, E>,
  );

describe('Todos', () => {
  it('lists the to-dos newest first', () =>
    run(
      Effect.gen(function* () {
        const todos = yield* Todos;
        yield* todos.add('Buy milk');
        yield* Effect.sleep('2 millis');
        yield* todos.add('Call Ada');
        const all = yield* todos.list;
        expect(all.map(({ title }) => title)).toEqual(['Call Ada', 'Buy milk']);
        expect(all.every(({ done }) => !done)).toBe(true);
      }),
    ));

  it('marks one done and not done again, and removes one', () =>
    run(
      Effect.gen(function* () {
        const todos = yield* Todos;
        const milk = yield* todos.add('Buy milk');
        expect((yield* todos.setDone(milk.id, true)).done).toBe(true);
        expect((yield* todos.setDone(milk.id, false)).done).toBe(false);
        yield* todos.remove(milk.id);
        expect(yield* todos.list).toEqual([]);
      }),
    ));

  it('refuses a to-do it does not have, or one removed', () =>
    run(
      Effect.gen(function* () {
        const todos = yield* Todos;
        const missing = yield* Effect.flip(todos.setDone('nope', true));
        expect(missing._tag).toBe('TodoNotFound');
        const milk = yield* todos.add('Buy milk');
        yield* todos.remove(milk.id);
        expect((yield* Effect.flip(todos.remove(milk.id)))._tag).toBe(
          'TodoNotFound',
        );
      }),
    ));

  it('watches the whole list now, then after every change', () =>
    run(
      Effect.gen(function* () {
        const todos = yield* Todos;
        yield* todos.add('Buy milk');
        const seen = yield* Effect.forkChild(
          Stream.runCollect(Stream.take(todos.watch, 3)),
        );
        yield* Effect.sleep('10 millis');
        const call = yield* todos.add('Call Ada');
        yield* todos.setDone(call.id, true);
        const lists = Array.from(yield* Fiber.join(seen));
        expect(lists.map((list) => list.length)).toEqual([1, 2, 2]);
        expect(lists[2]!.find(({ id }) => id === call.id)?.done).toBe(true);
      }),
    ));
});
