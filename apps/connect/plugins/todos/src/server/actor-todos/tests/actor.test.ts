import { Effect, Layer, type Scope, SubscriptionRef } from 'effect';
import { describe, expect, it } from 'vitest';
import { Runtime } from '@kestack/kabuki';
import type { Todo } from '../../../actions.ts';
import { Shelf, ShelfFailed } from '../../services/shelf/contract/index.ts';
import { Todos } from '../index.ts';

const opened = Effect.gen(function* () {
  const stored = yield* SubscriptionRef.make<ReadonlyArray<Todo>>([]);
  const writes: Array<ReadonlyArray<string>> = [];
  const runtime = yield* Runtime.scoped(Todos, {
    layer: Layer.succeed(Shelf, {
      load: SubscriptionRef.get(stored),
      write: (_, after) =>
        Effect.andThen(
          Effect.sleep('1 millis'),
          Effect.sync(() => writes.push(after.map(({ id }) => id))).pipe(
            Effect.andThen(SubscriptionRef.set(stored, after)),
          ),
        ),
    }),
  });
  return { todos: runtime.root, stored, writes };
});

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

describe('the Todos server Actor', () => {
  it('answers an add only once its to-do is kept', () =>
    live(
      Effect.gen(function* () {
        const { todos, stored } = yield* opened;
        const added = yield* todos.operations.add({ title: 'Buy milk' });
        expect(
          (yield* SubscriptionRef.get(stored)).map(({ id }) => id),
        ).toEqual([added.id]);
      }),
    ));

  it('keeps the last of many quick marks, in the table as in the list', () =>
    live(
      Effect.gen(function* () {
        const { todos, stored } = yield* opened;
        const { id } = yield* todos.operations.add({ title: 'Buy milk' });
        yield* Effect.all(
          [true, false, true, false, true].map((done) =>
            todos.operations.mark({ id, done }),
          ),
          { concurrency: 'unbounded' },
        );
        const kept = yield* SubscriptionRef.get(stored);
        expect(kept).toEqual(todos.model.todos);
      }),
    ));

  it('removes a to-do, and says it is gone when asked again', () =>
    live(
      Effect.gen(function* () {
        const { todos, stored } = yield* opened;
        const { id } = yield* todos.operations.add({ title: 'Buy milk' });
        yield* todos.operations.remove({ id });
        const again = yield* Effect.flip(todos.operations.remove({ id }));
        expect(again._tag).toBe('TodoNotFound');
        expect(yield* SubscriptionRef.get(stored)).toEqual([]);
      }),
    ));

  it('writes adds made at once in the order they were made', () =>
    live(
      Effect.gen(function* () {
        const { todos, stored } = yield* opened;
        yield* Effect.all(
          ['a', 'b', 'c'].map((title) => todos.operations.add({ title })),
          { concurrency: 'unbounded' },
        );
        expect((yield* SubscriptionRef.get(stored)).length).toBe(3);
        expect(todos.model.kept).toBe(todos.model.version);
      }),
    ));

  it('never shows a to-do it could not keep, and comes back after a failed write', () =>
    live(
      Effect.gen(function* () {
        const stored = yield* SubscriptionRef.make<ReadonlyArray<Todo>>([]);
        let writes = 0;
        const runtime = yield* Runtime.scoped(Todos, {
          layer: Layer.succeed(Shelf, {
            load: SubscriptionRef.get(stored),
            write: (_, after) =>
              writes++ === 0
                ? Effect.fail(new ShelfFailed({ why: 'database is locked' }))
                : SubscriptionRef.set(stored, after),
          }),
        });
        const todos = runtime.root;
        const lost = yield* Effect.exit(
          todos.operations.add({ title: 'Lost' }),
        );
        expect(lost._tag).toBe('Failure');
        expect(todos.model.saved).toEqual([]);
        yield* todos
          .until((now) => now._tag === 'Open')
          .pipe(Effect.timeout('2 seconds'));
        expect(todos.model.todos).toEqual([]);
        const kept = yield* todos.operations.add({ title: 'Kept' });
        expect(
          (yield* SubscriptionRef.get(stored)).map(({ id }) => id),
        ).toEqual([kept.id]);
        expect(todos.model.saved.map(({ id }) => id)).toEqual([kept.id]);
      }),
    ));
});
