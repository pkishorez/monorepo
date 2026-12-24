import {
  Deferred,
  Effect,
  Fiber,
  Layer,
  Schema,
  SubscriptionRef,
} from 'effect';
import { Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import { Replica } from '../../../index.js';
import { ReplicaMemory } from '../../../storage/memory.js';
import { Sync } from '../../tables/index.js';
import { Todo, eventually, live, run } from './fixtures.js';

type Todo = typeof Todo.Type;

const world = (pushes: boolean) =>
  Effect.gen(function* () {
    const list = yield* SubscriptionRef.make<ReadonlyArray<Todo>>([
      { id: 't1', title: 'Old' },
    ]);
    const answers = new Map<string, Deferred.Deferred<void, string>>();
    let reads = 0;
    const read = <A>(value: A) => {
      reads += 1;
      return value;
    };
    const Todos = Replica.collection('todos', {
      schema: Todo,
      id: 'id',
      sync: () =>
        pushes
          ? Sync.snapshot<Todo>({
              subscribe: () =>
                Stream.suspend(() => read(SubscriptionRef.changes(list))),
            })
          : Sync.snapshot<Todo>({
              fetch: () =>
                Effect.suspend(() => read(SubscriptionRef.get(list))),
            }),
    });
    const Rename = Replica.mutation('Rename', {
      requires: { todos: Todos },
      args: Schema.Struct({ title: Schema.String }),
      optimistic: ({ title }, { todos }) =>
        todos.at().update('t1', (todo) => {
          todo.title = title;
        }),
      error: Schema.String,
      run: ({ title }) =>
        Effect.gen(function* () {
          const answer = yield* Deferred.make<void, string>();
          answers.set(title, answer);
          yield* Deferred.await(answer);
          return { id: 't1', title };
        }),
      commit: (todo, _args, { todos }) => todos.at().upsert([todo]),
    });
    const Remove = Replica.mutation('Remove', {
      requires: { todos: Todos },
      args: Schema.Struct({}),
      optimistic: (_args, { todos }) => todos.at().delete('t1'),
      run: () => Effect.void,
      commit: (_result, _args, { todos }) => todos.at().remove(['t1']),
    });
    const context = yield* Layer.build(
      Todos.layer.pipe(Layer.provideMerge(ReplicaMemory.layer())),
    );
    const view = yield* Effect.provideContext(
      Effect.flatMap(Todos, (todos) => live<Todo>(todos.at())),
      context,
    );
    const shows = (...titles: ReadonlyArray<string>) =>
      eventually(() =>
        expect(view.toArray.map(({ title }) => title)).toEqual(titles),
      );
    yield* shows('Old');
    return {
      list,
      shows,
      push: (rows: ReadonlyArray<Todo>) =>
        Effect.provideContext(Todos.effect.upsert(rows), context),
      titles: () => view.toArray.map(({ title }) => title),
      reads: () => reads,
      remove: Effect.provideContext(Remove.effect.run({}), context),
      refuse: (title: string) => Deferred.fail(answers.get(title)!, 'refused'),
      rename: (title: string) =>
        Effect.gen(function* () {
          const running = yield* Effect.forkScoped(
            Effect.provideContext(Rename.effect.run({ title }), context),
          );
          yield* eventually(() => expect(answers.has(title)).toBe(true));
          return Effect.andThen(
            Deferred.succeed(answers.get(title)!, undefined),
            Fiber.join(running),
          );
        }),
    };
  });

describe('a committed answer', () => {
  it('is kept without reading the list again', () =>
    run(
      Effect.gen(function* () {
        const { rename, titles, reads } = yield* world(true);
        yield* yield* rename('New');
        expect(titles()).toEqual(['New']);
        expect(reads()).toBe(1);
      }),
    ));

  it('of the later of two writes wins, in whichever order they come', () =>
    run(
      Effect.gen(function* () {
        for (const [one, other] of [
          [0, 1],
          [1, 0],
        ] as const) {
          const { rename, titles, reads } = yield* world(true);
          const answers = [yield* rename('First'), yield* rename('Second')];
          yield* answers[one]!;
          yield* answers[other]!;
          yield* Effect.sleep('5 millis');
          expect(titles()).toEqual(['Second']);
          expect(reads()).toBeLessThanOrEqual(2);
        }
      }),
    ));

  it('never replaces what the list said since the write began', () =>
    run(
      Effect.gen(function* () {
        const { rename, list, titles } = yield* world(true);
        const answered = yield* rename('Mine');
        yield* SubscriptionRef.set(list, [{ id: 't1', title: 'Newer' }]);
        yield* Effect.sleep('5 millis');
        yield* answered;
        expect(titles()).toEqual(['Newer']);
      }),
    ));

  it('that the list brought already reads nothing again', () =>
    run(
      Effect.gen(function* () {
        const { rename, list, titles, reads } = yield* world(true);
        const answered = yield* rename('Mine');
        yield* SubscriptionRef.set(list, [{ id: 't1', title: 'Mine' }]);
        yield* Effect.sleep('5 millis');
        yield* answered;
        expect(titles()).toEqual(['Mine']);
        expect(reads()).toBe(1);
      }),
    ));

  it('reads the list again when an older list came while it was on its way', () =>
    run(
      Effect.gen(function* () {
        const { rename, push, list, titles, reads } = yield* world(false);
        const answered = yield* rename('Mine');
        yield* push([{ id: 't1', title: 'Older' }]);
        yield* SubscriptionRef.set(list, [{ id: 't1', title: 'Mine' }]);
        yield* answered;
        expect(titles()).toEqual(['Mine']);
        expect(reads()).toBe(2);
      }),
    ));

  it('does not bring back a row removed since', () =>
    run(
      Effect.gen(function* () {
        const { rename, remove, titles, reads } = yield* world(true);
        const answered = yield* rename('Mine');
        yield* remove;
        yield* answered;
        yield* Effect.sleep('5 millis');
        expect(titles()).toEqual([]);
        expect(reads()).toBe(1);
      }),
    ));
});

describe('while an answer is on its way', () => {
  it('shows what the list brings for other rows', () =>
    run(
      Effect.gen(function* () {
        const { rename, list, shows } = yield* world(true);
        const answered = yield* rename('New');
        yield* SubscriptionRef.set(list, [
          { id: 't1', title: 'Old' },
          { id: 't2', title: 'Other' },
        ]);
        yield* shows('New', 'Other');
        yield* answered;
      }),
    ));

  it('undoes only the change that failed', () =>
    run(
      Effect.gen(function* () {
        const { rename, refuse, shows, titles } = yield* world(true);
        const first = yield* rename('First');
        const second = yield* rename('Second');
        yield* refuse('First');
        yield* Effect.exit(first);
        expect(titles()).toEqual(['Second']);
        yield* refuse('Second');
        yield* Effect.exit(second);
        yield* shows('Old');
      }),
    ));
});
