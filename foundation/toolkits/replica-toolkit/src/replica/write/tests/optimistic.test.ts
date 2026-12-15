import { Effect, Fiber, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import { Replica } from '../../../index.js';
import { ReplicaMemory } from '../../../storage/memory.js';
import {
  Task,
  confirm,
  eventually,
  live,
  run,
  writer,
} from '../../tables/tests/fixtures.js';
import { optimistic } from '../attempt.js';

describe('an optimistic write', () => {
  it('show pending $sync until confirmed rows land', () =>
    run(
      Effect.gen(function* () {
        const Tasks = Replica.collection('tasks', { schema: Task, id: 'id' });
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(ReplicaMemory.layer())),
        );
        yield* Effect.gen(function* () {
          yield* Tasks.effect.upsert([
            {
              id: 'a',
              projectId: 'p',
              assigneeId: 'u',
              title: 'A',
              updatedAt: 1,
            },
          ]);
          const tasks = yield* Tasks;
          const source = tasks.at();
          const view = yield* live<any>(source);
          yield* eventually(() => expect(view.toArray).toHaveLength(1));
          let release: () => void = () => {};
          const gate = new Promise<void>((resolve) => (release = resolve));
          const rows = writer(source);
          const done = yield* Effect.forkScoped(
            optimistic({
              apply: () => {
                rows.update('a', (draft: { title: string }) => {
                  draft.title = 'A!';
                });
                rows.insert({
                  id: 'b',
                  projectId: 'p',
                  assigneeId: 'u',
                  title: 'B',
                  updatedAt: 2,
                });
              },
              run: Effect.promise(() => gate).pipe(
                Effect.andThen(
                  confirm(source).upsert!([
                    {
                      id: 'a',
                      projectId: 'p',
                      assigneeId: 'u',
                      title: 'A!',
                      updatedAt: 3,
                    },
                    {
                      id: 'b',
                      projectId: 'p',
                      assigneeId: 'u',
                      title: 'B',
                      updatedAt: 3,
                    },
                  ]),
                ),
              ),
            }),
          );
          yield* eventually(() =>
            expect(
              view.toArray.map(({ id, $sync }) => [id, $sync]).sort(),
            ).toEqual([
              ['a', { status: 'pending', op: 'update' }],
              ['b', { status: 'pending', op: 'insert' }],
            ]),
          );
          release();
          yield* Effect.promise(
            () => new Promise((resolve) => setTimeout(resolve, 5)),
          );
          yield* eventually(() =>
            expect(
              view.toArray
                .map(({ id, title, $sync }) => [id, title, $sync.status])
                .sort(),
            ).toEqual([
              ['a', 'A!', 'synced'],
              ['b', 'B', 'synced'],
            ]),
          );
          void done;
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('stops run and rolls back when the caller is interrupted', () =>
    run(
      Effect.gen(function* () {
        const Tasks = Replica.collection('tasks', { schema: Task, id: 'id' });
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(ReplicaMemory.layer())),
        );
        yield* Effect.gen(function* () {
          yield* Tasks.effect.upsert([
            {
              id: 'a',
              projectId: 'p',
              assigneeId: 'u',
              title: 'A',
              updatedAt: 1,
            },
          ]);
          const tasks = yield* Tasks;
          const source = tasks.at();
          const view = yield* live<any>(source);
          yield* eventually(() => expect(view.toArray).toHaveLength(1));
          let stopped = false;
          const rows = writer(source);
          const fiber = yield* Effect.forkChild(
            optimistic({
              apply: () =>
                rows.update('a', (draft: { title: string }) => {
                  draft.title = 'A!';
                }),
              run: Effect.never.pipe(
                Effect.onInterrupt(() =>
                  Effect.sync(() => {
                    stopped = true;
                  }),
                ),
              ),
            }),
          );
          yield* eventually(() =>
            expect(view.toArray).toMatchObject([
              { title: 'A!', $sync: { status: 'pending', op: 'update' } },
            ]),
          );
          yield* Fiber.interrupt(fiber);
          expect(stopped).toBe(true);
          expect(view.toArray).toMatchObject([
            { title: 'A', $sync: { status: 'synced' } },
          ]);
        }).pipe(Effect.provideContext(context));
      }),
    ));
});
