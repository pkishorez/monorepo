import { Effect, Layer, Queue, Stream, SubscriptionRef } from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import { Partition, Replica } from '../../../index.js';
import { ReplicaMemory } from '../../../storage/memory.js';
import { Sync } from '../index.js';
import {
  Task,
  confirm,
  eventually,
  live,
  memory,
  mount,
  run,
  tick,
  timed,
} from './fixtures.js';

const task = (id: string, title = id, projectId = 'p1'): Task => ({
  id,
  projectId,
  assigneeId: 'u1',
  title,
  updatedAt: 1,
});

const pause = Effect.gen(function* () {
  for (let at = 0; at < 20; at++) yield* tick;
});

const pushed = (first: ReadonlyArray<Task>) =>
  Effect.gen(function* () {
    const list = yield* SubscriptionRef.make(first);
    let opened = 0;
    const Tasks = Replica.collection('tasks', {
      schema: Task,
      id: 'id',
      sync: () =>
        Sync.snapshot<Task>({
          subscribe: () =>
            Stream.suspend(() => {
              opened += 1;
              return SubscriptionRef.changes(list);
            }),
        }),
    });
    return { Tasks, list, opened: () => opened };
  });

const titles = (view: { readonly toArray: ReadonlyArray<Task> }) =>
  view.toArray.map(({ id, title }) => `${id}:${title}`).sort();

describe('a whole list', () => {
  it('removes a row committed here that its backend deleted before any list carried it', () =>
    run(
      Effect.gen(function* () {
        const { Tasks, list } = yield* pushed([task('a')]);
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const source = (yield* Tasks).at();
          const view = yield* live<Task>(source);
          yield* eventually(() => expect(titles(view)).toEqual(['a:a']));
          yield* confirm(source).insert!([task('b')]);
          yield* eventually(() => expect(titles(view)).toEqual(['a:a', 'b:b']));
          yield* SubscriptionRef.set(list, [task('a', 'again')]);
          yield* eventually(() => expect(titles(view)).toEqual(['a:again']));
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('puts back a row changed here to something its backend no longer says', () =>
    run(
      Effect.gen(function* () {
        const { Tasks, list } = yield* pushed([task('a'), task('b')]);
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const source = (yield* Tasks).at();
          const view = yield* live<Task>(source);
          yield* eventually(() => expect(titles(view)).toEqual(['a:a', 'b:b']));
          yield* confirm(source).upsert!([task('a', 'undone since')]);
          yield* SubscriptionRef.set(list, [task('a'), task('b', 'again')]);
          yield* eventually(() =>
            expect(titles(view)).toEqual(['a:a', 'b:again']),
          );
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('leaves the rows of another partition, and one committed while it was fetched', () =>
    run(
      Effect.gen(function* () {
        const asked = yield* Queue.unbounded<void>();
        const answers = yield* Queue.unbounded<ReadonlyArray<Task>>();
        const Tasks = Replica.collection('tasks', {
          schema: Task,
          id: 'id',
          partitions: [
            Partition.by(['projectId'], () =>
              Sync.snapshot<Task>({
                fetch: () =>
                  Effect.andThen(
                    Queue.offer(asked, undefined),
                    Queue.take(answers),
                  ),
              }),
            ),
          ],
        });
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          yield* Tasks.effect.upsert([task('x', 'x', 'p2')]);
          const source = (yield* Tasks).at();
          yield* mount(source.cachedOnly());
          const p1 = yield* mount(source, [{ projectId: ['p1'] }]);
          yield* Queue.take(asked);
          yield* confirm(source).insert!([task('b')]);
          yield* Queue.offer(answers, [task('a')]);
          yield* eventually(() => expect(p1.current().fetching).toBe(false));
          const ids = () => [...source.keys()].map((key) => String(key)).sort();
          yield* eventually(() => expect(ids()).toEqual(['a', 'b', 'x']));
          yield* p1.refresh;
          yield* Queue.take(asked);
          yield* Queue.offer(answers, [task('a')]);
          yield* eventually(() => expect(ids()).toEqual(['a', 'x']));
        }).pipe(Effect.provideContext(context));
      }),
    ));
});

describe('a partition marked stale', () => {
  it('still says when it was last fetched', () =>
    run(
      Effect.gen(function* () {
        const { Tasks } = yield* pushed([]);
        const Kept = Replica.query('kept', {
          requires: { tasks: Tasks },
          query:
            (_args, { tasks }) =>
            (q) =>
              q.from({ task: tasks.at().cachedOnly() }),
        });
        const All = Replica.query('all', {
          requires: { tasks: Tasks },
          query:
            (_args, { tasks }) =>
            (q) =>
              q.from({ task: tasks.at() }),
        });
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          yield* All.effect.snapshot({});
          const before = yield* Kept.effect.snapshot({});
          expect(before).toMatchObject({ _tag: 'Success', value: [] });
          yield* All.effect.refresh({});
          expect(yield* Kept.effect.snapshot({})).toMatchObject({
            at: (before as { readonly at: number }).at,
          });
        }).pipe(Effect.provideContext(context));
      }),
    ));
});

describe('a second tab', () => {
  it('is current once the tab whose list is live says so, and opens nothing', () =>
    run(
      Effect.gen(function* () {
        const { Tasks, opened } = yield* pushed([task('a')]);
        const world = ReplicaMemory.shared();
        const tab = Effect.gen(function* () {
          const context = yield* Layer.build(
            Tasks.layer.pipe(Layer.provideMerge(world.layer())),
          );
          return yield* Effect.flatMap(Tasks, (tasks) =>
            mount(tasks.at()),
          ).pipe(Effect.provideContext(context));
        });
        const first = yield* tab;
        yield* eventually(() => expect(first.current().fetching).toBe(false));
        yield* pause;
        const second = yield* tab;
        yield* eventually(() =>
          expect(second.current()).toMatchObject({
            synced: true,
            fetching: false,
            stale: false,
          }),
        );
        expect(opened()).toBe(1);
      }),
    ));

  it('has the tab that fetched its list once fetch it again', () =>
    run(
      Effect.gen(function* () {
        let fetches = 0;
        const Tasks = Replica.collection('tasks', {
          schema: Task,
          id: 'id',
          sync: () =>
            Sync.snapshot<Task>({
              fetch: () => Effect.sync(() => ((fetches += 1), [task('a')])),
            }),
        });
        const world = ReplicaMemory.shared();
        const tab = Effect.gen(function* () {
          const context = yield* Layer.build(
            Tasks.layer.pipe(Layer.provideMerge(world.layer())),
          );
          return yield* Effect.flatMap(Tasks, (tasks) =>
            mount(tasks.at()),
          ).pipe(Effect.provideContext(context));
        });
        const first = yield* tab;
        yield* eventually(() => expect(first.current().fetching).toBe(false));
        yield* pause;
        const second = yield* tab;
        yield* eventually(() =>
          expect(second.current()).toMatchObject({
            fetching: false,
            stale: false,
          }),
        );
        expect(fetches).toBe(2);
      }),
    ));
});

describe('Sync.newToOld, when an older page keeps failing', () => {
  it('tries that page again less and less often, and goes on with the new rows', () =>
    timed(
      Effect.gen(function* () {
        let newest = 0;
        let older = 0;
        const rows = [task('n')];
        const Tasks = Replica.collection('tasks', {
          schema: Task,
          id: 'id',
          version: (row) => row.updatedAt,
          sync: () =>
            Sync.newToOld<Task>({
              fetchOlder: ({ before }) =>
                Effect.suspend(() => {
                  if (before === null) {
                    newest += 1;
                    return Effect.succeed([task('n')]);
                  }
                  older += 1;
                  return Effect.fail(new Error('bad page'));
                }),
              fetchNewer: ({ after }) =>
                Effect.sync(() =>
                  rows.filter(
                    ({ updatedAt }) => updatedAt > (after?.updatedAt ?? 0),
                  ),
                ),
              pollEvery: '10 seconds',
              initialPages: Infinity,
            }),
        });
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const source = (yield* Tasks).at();
          const mounted = yield* mount(source);
          const seconds = (count: number) =>
            Effect.gen(function* () {
              for (let at = 0; at < count; at++) {
                yield* tick;
                yield* tick;
                yield* TestClock.adjust('1 second');
              }
              yield* pause;
            });
          yield* pause;
          yield* seconds(7);
          expect(older).toBe(4);
          rows.push({ ...task('newer'), updatedAt: 2 });
          yield* seconds(113);
          expect(older).toBe(8);
          expect(newest).toBe(1);
          expect(source.size).toBe(2);
          expect(mounted.current().hasOlder).toBe(true);
        }).pipe(Effect.provideContext(context));
      }),
    ));
});
