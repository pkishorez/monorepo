import { Effect, Fiber, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Mutation, Query } from '../public.ts';
import { cached, reader, wait } from './fixtures.ts';

/*
 * A Mutation over a task server: its patches show at once, come off at once
 * when it fails or is stopped, and come off as the reload lands when it
 * succeeds.
 */

const Task = Schema.Struct({ id: Schema.String, notes: Schema.String });

const tasks = () => {
  const notes = new Map<string, string>([['1', 'old']]);
  let failing = false;
  const GetTask = Query.make('GetTask', {
    args: Schema.Struct({ id: Schema.String }),
    success: Task,
    run: ({ id }) =>
      Effect.sleep('100 millis').pipe(
        Effect.as({ id, notes: notes.get(id) ?? '' }),
      ),
    staleTime: Infinity,
    tags: ({ id }) => [`task:${id}`],
  });
  const SaveNotes = Mutation.make('SaveNotes', {
    run: ({ id, notes: next }: { id: string; notes: string }) =>
      Effect.sleep('50 millis').pipe(
        Effect.andThen(
          Effect.suspend(() => {
            if (failing) return Effect.fail('refused' as const);
            notes.set(id, next);
            return Effect.void;
          }),
        ),
      ),
    optimistic: ({ id, notes: next }) => [
      GetTask.patch({ id }, (task) => ({ ...task, notes: next })),
    ],
    invalidates: ({ id }) => [`task:${id}`],
  });
  return { GetTask, SaveNotes, fail: () => void (failing = true) };
};

describe('a Mutation', () => {
  it('shows its patch at once, and takes it off as the reload lands', () =>
    cached(
      Effect.gen(function* () {
        const { GetTask, SaveNotes } = tasks();
        const one = yield* reader(GetTask, { id: '1' });
        yield* wait(100);
        const saving = yield* Effect.forkChild(
          SaveNotes({ id: '1', notes: 'new' }),
        );
        yield* wait(0);
        expect(one.last()).toMatchObject({
          value: { notes: 'new' },
          fetching: false,
        });
        yield* wait(50);
        yield* Fiber.join(saving);
        expect(one.last()).toMatchObject({
          value: { notes: 'new' },
          fetching: true,
        });
        yield* wait(100);
        expect(one.last()).toMatchObject({
          value: { notes: 'new' },
          fetching: false,
          at: 250,
        });
        // Never back to the old notes in between.
        expect(
          one.seen.map((each) =>
            each._tag === 'Pending' ? null : each.value?.notes,
          ),
        ).toEqual(['old', 'new', 'new', 'new']);
        expect(SaveNotes.name).toBe('SaveNotes');
      }),
    ));

  it('takes its patch off at once when it fails', () =>
    cached(
      Effect.gen(function* () {
        const { GetTask, SaveNotes, fail } = tasks();
        const one = yield* reader(GetTask, { id: '1' });
        yield* wait(100);
        fail();
        const saving = yield* Effect.forkChild(
          Effect.flip(SaveNotes({ id: '1', notes: 'new' })),
        );
        yield* wait(0);
        expect(one.last()).toMatchObject({ value: { notes: 'new' } });
        yield* wait(50);
        expect(yield* Fiber.join(saving)).toBe('refused');
        expect(one.last()).toMatchObject({
          value: { notes: 'old' },
          fetching: false,
        });
      }),
    ));

  it('takes its patch off at once when it is interrupted', () =>
    cached(
      Effect.gen(function* () {
        const { GetTask, SaveNotes } = tasks();
        const one = yield* reader(GetTask, { id: '1' });
        yield* wait(100);
        const saving = yield* Effect.forkChild(
          SaveNotes({ id: '1', notes: 'new' }),
        );
        yield* wait(0);
        expect(one.last()).toMatchObject({ value: { notes: 'new' } });
        yield* Fiber.interrupt(saving);
        yield* wait(0);
        expect(one.last()).toMatchObject({
          value: { notes: 'old' },
          fetching: false,
        });
      }),
    ));

  it('lays each run as its own layer: one failing leaves the other', () =>
    cached(
      Effect.gen(function* () {
        const { GetTask, SaveNotes } = tasks();
        const one = yield* reader(GetTask, { id: '1' });
        yield* wait(100);
        const first = yield* Effect.forkChild(
          SaveNotes({ id: '1', notes: 'a' }),
        );
        yield* wait(10);
        const second = yield* Effect.forkChild(
          SaveNotes({ id: '1', notes: 'b' }),
        );
        yield* wait(0);
        expect(one.last()).toMatchObject({ value: { notes: 'b' } });
        yield* Fiber.interrupt(second);
        yield* wait(0);
        expect(one.last()).toMatchObject({ value: { notes: 'a' } });
        yield* Fiber.interrupt(first);
      }),
    ));

  it('reloads what it invalidates, read or not, once it succeeds', () =>
    cached(
      Effect.gen(function* () {
        const { GetTask, SaveNotes } = tasks();
        yield* Effect.forkChild(GetTask.prefetchEffect({ id: '1' }));
        yield* wait(100);
        const saving = yield* Effect.forkChild(
          SaveNotes({ id: '1', notes: 'new' }),
        );
        yield* wait(50);
        yield* Fiber.join(saving);
        // Read by no one: marked stale, so its next reader fetches it.
        const one = yield* reader(GetTask, { id: '1' });
        expect(one.last()).toMatchObject({
          value: { notes: 'old' },
          stale: true,
          fetching: true,
        });
        yield* wait(100);
        expect(one.last()).toMatchObject({
          value: { notes: 'new' },
          stale: false,
        });
      }),
    ));
});
