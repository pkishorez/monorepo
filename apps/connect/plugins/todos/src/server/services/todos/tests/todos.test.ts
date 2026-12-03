import { Effect, Fiber, Layer, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { todosTable } from '../../../db/index.ts';
import { Todos, type TodosService } from '../contract/index.ts';
import { TodosReal } from '../real/index.ts';

const run = <A, E>(test: (todos: TodosService) => Effect.Effect<A, E>) =>
  Effect.runPromise(
    Effect.flatMap(Todos, test).pipe(
      Effect.provide(
        TodosReal.pipe(Layer.provide(Memory.bind(todosTable).layer)),
      ),
      Effect.scoped,
    ),
  );

describe('Todos', () => {
  it('lists the to-dos newest first', () =>
    run((todos) =>
      Effect.gen(function* () {
        yield* todos.add('Buy milk');
        yield* Effect.sleep('2 millis');
        yield* todos.add('Call Ada');
        const all = yield* todos.list;
        expect(all.map(({ title }) => title)).toEqual(['Call Ada', 'Buy milk']);
        expect(all.every(({ done }) => !done)).toBe(true);
      }),
    ));

  it('marks one done and not done again, and removes one', () =>
    run((todos) =>
      Effect.gen(function* () {
        const milk = yield* todos.add('Buy milk');
        expect((yield* todos.setDone(milk.id, true)).done).toBe(true);
        expect((yield* todos.setDone(milk.id, false)).done).toBe(false);
        yield* todos.remove(milk.id);
        expect(yield* todos.list).toEqual([]);
      }),
    ));

  it('refuses a to-do it does not have, or one removed', () =>
    run((todos) =>
      Effect.gen(function* () {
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
    run((todos) =>
      Effect.gen(function* () {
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
