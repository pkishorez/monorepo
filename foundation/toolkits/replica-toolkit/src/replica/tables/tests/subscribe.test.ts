import { Duration, Effect, Fiber, Layer, Queue, Stream } from 'effect';
import type { Cause } from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import { Replica, RetryAfter } from '../../../index.js';
import { ReplicaMemory } from '../../../storage/memory.js';
import { Sync } from '../index.js';
import {
  Task,
  eventually,
  live,
  memory,
  mount,
  refreshed,
  run,
  tick,
  timed,
} from './fixtures.js';

const task = (id: string, title = id): Task => ({
  id,
  projectId: 'p1',
  assigneeId: 'u1',
  title,
  updatedAt: 1,
});

const pause = Effect.gen(function* () {
  for (let at = 0; at < 10; at++) yield* tick;
});

type Feed = Queue.Queue<ReadonlyArray<Task>, Error | Cause.Done>;

const backend = () => {
  const opened: Array<Feed> = [];
  return {
    opened,
    last: () => opened.at(-1)!,
    subscribe: () =>
      Stream.unwrap(
        Effect.gen(function* () {
          const feed: Feed = yield* Queue.unbounded<
            ReadonlyArray<Task>,
            Error | Cause.Done
          >();
          opened.push(feed);
          return Stream.fromQueue(feed);
        }),
      ),
  };
};

const tasksFrom = (server: ReturnType<typeof backend>) =>
  Replica.collection('tasks', {
    schema: Task,
    id: 'id',
    sync: () => Sync.snapshot<Task>({ subscribe: server.subscribe }),
  });

const AllTasks = (Tasks: ReturnType<typeof tasksFrom>) =>
  Replica.query('all-tasks', {
    requires: { tasks: Tasks },
    query:
      (_args, { tasks }) =>
      (q) =>
        q.from({ task: tasks.at() }),
  });

describe('Sync.snapshot with only a subscription', () => {
  it('needs fetch or subscribe', () => {
    // @ts-expect-error -- one of the two says where the list comes from
    expect(Sync.snapshot<Task>({})).toBeDefined();
  });

  it('opens it once, and is pending until its first list', () =>
    run(
      Effect.gen(function* () {
        const server = backend();
        const Tasks = tasksFrom(server);
        const All = AllTasks(Tasks);
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const tasks = yield* Tasks;
          const mounted = yield* mount(tasks.at());
          const seen: Array<any> = [];
          yield* Effect.forkScoped(
            Stream.runForEach(All.effect.stream({}), (result) =>
              Effect.sync(() => void seen.push(result)),
            ),
          );
          yield* eventually(() => expect(server.opened).toHaveLength(1));
          yield* pause;
          expect(seen.every(({ _tag }) => _tag === 'Pending')).toBe(true);
          expect(mounted.current()).toMatchObject({
            synced: false,
            fetching: true,
            failures: 0,
          });
          const status = mounted.parts[0]!.status;
          expect(status.get()).toMatchObject({
            phase: 'catching-up',
            checkedAt: null,
          });

          yield* Queue.offer(server.last(), [task('a'), task('b')]);
          yield* eventually(() => expect(status.get().phase).toBe('live'));
          expect(status.get().checkedAt).not.toBeNull();
          expect(mounted.current()).toMatchObject({
            synced: true,
            fetching: false,
            stale: false,
          });
          yield* eventually(() =>
            expect(seen.at(-1)).toMatchObject({
              _tag: 'Success',
              fetching: false,
              stale: false,
            }),
          );
          expect(seen.at(-1).value).toHaveLength(2);

          const view = yield* live<Task>(tasks.at());
          yield* Queue.offer(server.last(), [task('b', 'renamed')]);
          yield* eventually(() =>
            expect(view.toArray.map(({ id, title }) => [id, title])).toEqual([
              ['b', 'renamed'],
            ]),
          );
          expect(server.opened).toHaveLength(1);
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('an empty first list is synced and empty, not pending', () =>
    run(
      Effect.gen(function* () {
        const server = backend();
        const Tasks = tasksFrom(server);
        const All = AllTasks(Tasks);
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        const reading = yield* Effect.forkScoped(
          All.effect.stream({}).pipe(
            Stream.filter(
              (result) => result._tag === 'Success' && !result.fetching,
            ),
            Stream.runHead,
            Effect.provideContext(context),
          ),
        );
        yield* eventually(() => expect(server.opened).toHaveLength(1));
        yield* Queue.offer(server.last(), []);
        expect(yield* Fiber.join(reading)).toMatchObject({
          value: { _tag: 'Success', value: [], stale: false },
        });
      }),
    ));

  it('a refresh opens it again and waits for the next first list', () =>
    run(
      Effect.gen(function* () {
        const server = backend();
        const Tasks = tasksFrom(server);
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const tasks = yield* Tasks;
          const source = tasks.at();
          const mounted = yield* mount(source);
          yield* eventually(() => expect(server.opened).toHaveLength(1));
          yield* Queue.offer(server.last(), [task('a')]);
          yield* eventually(() => expect(mounted.current().synced).toBe(true));
          let sizeWhenDone = 0;
          const refreshing = yield* Effect.forkScoped(
            Effect.tap(refreshed(source), () =>
              Effect.sync(() => void (sizeWhenDone = source.size)),
            ),
          );
          yield* eventually(() => expect(server.opened).toHaveLength(2));
          yield* pause;
          expect(refreshing.pollUnsafe()).toBeUndefined();
          yield* Queue.offer(server.last(), [task('a'), task('b')]);
          yield* Fiber.join(refreshing);
          expect(sizeWhenDone).toBe(2);
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('backs off 1s, 2s while it fails, and one list is a recovery', () =>
    timed(
      Effect.gen(function* () {
        const server = backend();
        const Tasks = tasksFrom(server);
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const tasks = yield* Tasks;
          const mounted = yield* mount(tasks.at());
          const fails = (failures: number) =>
            Effect.gen(function* () {
              yield* Queue.fail(server.last(), new Error('socket closed'));
              yield* eventually(() =>
                expect(mounted.current()).toMatchObject({
                  failures,
                  fetching: false,
                }),
              );
              yield* pause;
            });
          const opens = (count: number) =>
            eventually(() => expect(server.opened).toHaveLength(count));

          yield* opens(1);
          yield* fails(1);
          yield* TestClock.adjust('999 millis');
          yield* pause;
          expect(server.opened).toHaveLength(1);
          yield* TestClock.adjust('1 millis');
          yield* opens(2);
          yield* fails(2);
          yield* TestClock.adjust('1 second');
          yield* pause;
          expect(server.opened).toHaveLength(2);
          yield* TestClock.adjust('1 second');
          yield* opens(3);
          expect(mounted.current().failures).toBe(2);
          yield* Queue.offer(server.last(), [task('a')]);
          yield* eventually(() =>
            expect(mounted.current()).toMatchObject({
              failures: 0,
              error: null,
              synced: true,
            }),
          );

          yield* fails(1);
          expect(tasks.at().size).toBe(1);
          yield* TestClock.adjust('1 second');
          yield* opens(4);
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('opens it again after it ended, and one that ended with no list failed', () =>
    timed(
      Effect.gen(function* () {
        const server = backend();
        const Tasks = tasksFrom(server);
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const tasks = yield* Tasks;
          const mounted = yield* mount(tasks.at());
          yield* eventually(() => expect(server.opened).toHaveLength(1));
          yield* Queue.offer(server.last(), [task('a')]);
          yield* eventually(() => expect(mounted.current().synced).toBe(true));
          yield* Queue.end(server.last());
          yield* pause;
          expect(server.opened).toHaveLength(1);
          expect(mounted.current().failures).toBe(0);
          yield* TestClock.adjust('1 second');
          yield* eventually(() => expect(server.opened).toHaveLength(2));
          yield* Queue.end(server.last());
          yield* eventually(() =>
            expect(mounted.current()).toMatchObject({
              failures: 1,
              error: new Error('the subscription ended before its first list'),
            }),
          );
          yield* pause;
          yield* TestClock.adjust('1 second');
          yield* eventually(() => expect(server.opened).toHaveLength(3));
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('is opened by one tab, and the other follows its lists', () =>
    run(
      Effect.gen(function* () {
        const server = backend();
        const Tasks = tasksFrom(server);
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
        const second = yield* tab;
        yield* eventually(() => expect(server.opened).toHaveLength(1));
        yield* pause;
        expect(second.current().synced).toBe(false);
        yield* Queue.offer(server.last(), [task('a')]);
        for (const each of [first, second])
          yield* eventually(() =>
            expect(each.current()).toMatchObject({
              synced: true,
              fetching: false,
            }),
          );
        expect(server.opened).toHaveLength(1);
      }),
    ));
});

describe('Sync.oldToNew with only a subscription', () => {
  it('catches up with its first batch, and opens again after the newest row', () =>
    timed(
      Effect.gen(function* () {
        const server = backend();
        const asked: Array<number | null> = [];
        const Tasks = Replica.collection('tasks', {
          schema: Task,
          id: 'id',
          version: (row) => row.updatedAt,
          sync: () =>
            Sync.oldToNew<Task>({
              subscribe: ({ after }) => {
                asked.push(after?.updatedAt ?? null);
                return server.subscribe();
              },
            }),
        });
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const tasks = yield* Tasks;
          const mounted = yield* mount(tasks.at());
          yield* eventually(() => expect(server.opened).toHaveLength(1));
          yield* pause;
          expect(mounted.current()).toMatchObject({
            synced: false,
            fetching: true,
          });
          yield* Queue.offer(server.last(), [task('a')]);
          yield* eventually(() =>
            expect(mounted.current()).toMatchObject({
              synced: true,
              fetching: false,
            }),
          );
          yield* Queue.offer(server.last(), [{ ...task('b'), updatedAt: 2 }]);
          yield* eventually(() => expect(tasks.at().size).toBe(2));
          yield* Queue.end(server.last());
          yield* pause;
          yield* TestClock.adjust('1 second');
          yield* eventually(() => expect(asked).toEqual([null, 2]));
          yield* Queue.offer(server.last(), []);
          yield* eventually(() => expect(mounted.current().synced).toBe(true));
          expect(tasks.at().size).toBe(2);
        }).pipe(Effect.provideContext(context));
      }),
    ));
});

describe('RetryAfter', () => {
  const failing = (first: Duration.Input) =>
    Effect.gen(function* () {
      let calls = 0;
      const Tasks = Replica.collection('tasks', {
        schema: Task,
        id: 'id',
        sync: () =>
          Sync.snapshot<Task>({
            fetch: () =>
              Effect.suspend(() => {
                calls += 1;
                return Effect.fail(new Error('offline'));
              }),
          }),
      });
      const context = yield* Layer.build(
        Tasks.layer.pipe(
          Layer.provideMerge(memory()),
          Layer.provide(
            Layer.succeed(RetryAfter, Duration.fromInputUnsafe(first)),
          ),
        ),
      );
      const mounted = yield* Effect.flatMap(Tasks, (tasks) =>
        mount(tasks.at()),
      ).pipe(Effect.provideContext(context));
      const fails = (failures: number) =>
        Effect.andThen(
          eventually(() => expect(mounted.current().failures).toBe(failures)),
          pause,
        );
      return { fails, calls: () => calls };
    });

  it('given to the app Layer, sets the first retry, and each after doubles it', () =>
    timed(
      Effect.gen(function* () {
        const { fails, calls } = yield* failing('10 millis');
        yield* fails(1);
        yield* TestClock.adjust('9 millis');
        yield* pause;
        expect(calls()).toBe(1);
        yield* TestClock.adjust('1 millis');
        yield* fails(2);
        yield* TestClock.adjust('20 millis');
        yield* fails(3);
      }),
    ));

  it('never waits longer than 30 seconds', () =>
    timed(
      Effect.gen(function* () {
        const { fails } = yield* failing('20 seconds');
        yield* fails(1);
        yield* TestClock.adjust('20 seconds');
        yield* fails(2);
        yield* TestClock.adjust('30 seconds');
        yield* fails(3);
      }),
    ));

  it('sets how soon an ended subscription opens again', () =>
    timed(
      Effect.gen(function* () {
        let opened = 0;
        const Tasks = Replica.collection('tasks', {
          schema: Task,
          id: 'id',
          sync: () =>
            Sync.snapshot<Task>({
              fetch: () => Effect.succeed([task('a')]),
              subscribe: () =>
                Stream.suspend(() => {
                  opened += 1;
                  return Stream.empty;
                }),
            }),
        });
        const context = yield* Layer.build(
          Tasks.layer.pipe(
            Layer.provideMerge(memory()),
            Layer.provide(Layer.succeed(RetryAfter, Duration.millis(5))),
          ),
        );
        yield* Effect.flatMap(Tasks, (tasks) => mount(tasks.at())).pipe(
          Effect.provideContext(context),
        );
        yield* eventually(() => expect(opened).toBe(1));
        yield* pause;
        yield* TestClock.adjust('5 millis');
        yield* eventually(() => expect(opened).toBe(2));
      }),
    ));
});
