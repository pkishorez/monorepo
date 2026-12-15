import { Deferred, Effect, Layer, SubscriptionRef } from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import { Replica } from '../../../index.js';
import { Partition, Sync } from '../index.js';
import {
  AccountGroup,
  Task,
  eq,
  eventually,
  live,
  memory,
  run,
  timed,
} from './fixtures.js';
import { mount } from './fixtures.js';

const task = (id: string, updatedAt: number, projectId = 'p1'): Task => ({
  id,
  projectId,
  assigneeId: 'u1',
  title: id,
  updatedAt,
});

const PAGE = 2;

const backend = (rows: Array<Task>) => ({
  rows,
  newer: (after: Task | null) =>
    Effect.sync(() =>
      rows
        .filter((row) => after === null || row.updatedAt > after.updatedAt)
        .sort((a, b) => a.updatedAt - b.updatedAt)
        .slice(0, PAGE),
    ),
  older: (before: Task | null) =>
    Effect.sync(() =>
      rows
        .filter((row) => before === null || row.updatedAt < before.updatedAt)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, PAGE),
    ),
});

describe('sync strategies', () => {
  it('oldToNew catches up page by page, keeps its cursor and polls for more', () =>
    timed(
      Effect.gen(function* () {
        const server = backend([task('a', 1), task('b', 2), task('c', 3)]);
        const Tasks = Replica.collection('tasks', {
          group: AccountGroup,
          schema: Task,
          id: 'id',
          version: (row) => row.updatedAt,
          sync: () =>
            Sync.oldToNew<Task>({
              fetch: ({ after }) => server.newer(after),
              pollEvery: '10 seconds',
            }),
        });
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const tasks = yield* Tasks;
          const mounted = yield* mount(tasks.at({ account: 'x' }));
          const view = yield* live<Task>(tasks.at({ account: 'x' }));
          yield* eventually(() => expect(view.toArray).toHaveLength(3));
          expect(mounted.parts[0]!.status.get().state).toMatchObject({
            cursor: { id: 'c' },
          });
          server.rows.push(task('d', 4));
          yield* TestClock.adjust('10 seconds');
          yield* eventually(() => expect(view.toArray).toHaveLength(4));
          expect(mounted.current()).toMatchObject({
            synced: true,
            stale: false,
            failures: 0,
          });
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('newToOld shows the newest page first and pages back on loadOlder', () =>
    timed(
      Effect.gen(function* () {
        const server = backend([1, 2, 3, 4, 5].map((at) => task(`t${at}`, at)));
        const Activity = Replica.collection('activity', {
          schema: Task,
          id: 'id',
          version: (row) => row.updatedAt,
          sync: () =>
            Sync.newToOld<Task>({
              fetchOlder: ({ before }) => server.older(before),
              fetchNewer: ({ after }) => server.newer(after),
            }),
        });
        const context = yield* Layer.build(
          Activity.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const activity = yield* Activity;
          const mounted = yield* mount(activity.at());
          const view = yield* live<Task>(activity.at());
          yield* eventually(() =>
            expect(view.toArray.map(({ id }) => id).sort()).toEqual([
              't4',
              't5',
            ]),
          );
          yield* eventually(() =>
            expect(mounted.current().hasOlder).toBe(true),
          );
          yield* mounted.loadOlder;
          yield* eventually(() => expect(view.toArray).toHaveLength(4));
          yield* mounted.loadOlder;
          yield* eventually(() => expect(view.toArray).toHaveLength(5));
          yield* eventually(() =>
            expect(mounted.current().loadingOlder).toBe(false),
          );
          yield* mounted.loadOlder;
          yield* eventually(() =>
            expect(mounted.current().hasOlder).toBe(false),
          );
          server.rows.push(task('t6', 6));
          yield* mounted.refresh;
          yield* eventually(() => expect(view.toArray).toHaveLength(6));
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('newToOld follows new rows while it still reads its older first pages', () =>
    run(
      Effect.gen(function* () {
        const server = backend(
          [1, 2, 3, 4, 5, 6, 7, 8].map((at) => task(`t${at}`, at)),
        );
        const gate = yield* Deferred.make<void>();
        const Activity = Replica.collection('activity', {
          schema: Task,
          id: 'id',
          version: (row) => row.updatedAt,
          sync: () =>
            Sync.newToOld<Task>({
              fetchOlder: ({ before }) =>
                Effect.andThen(
                  before === null ? Effect.void : Deferred.await(gate),
                  Effect.delay(server.older(before), '2 millis'),
                ),
              fetchNewer: ({ after }) => server.newer(after),
              initialPages: Infinity,
              pollEvery: '5 millis',
            }),
        });
        const context = yield* Layer.build(
          Activity.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const activity = yield* Activity;
          const mounted = yield* mount(activity.at());
          const view = yield* live<Task>(activity.at());
          const shows = (ids: ReadonlyArray<string>) =>
            eventually(() =>
              expect(view.toArray.map(({ id }) => id).sort()).toEqual(ids),
            );
          yield* shows(['t7', 't8']);
          server.rows.push(task('t9', 9));
          yield* shows(['t7', 't8', 't9']);
          yield* mounted.loadOlder;
          yield* eventually(() =>
            expect(mounted.current().loadingOlder).toBe(true),
          );
          yield* Deferred.succeed(gate, undefined);
          yield* shows(server.rows.map(({ id }) => id));
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('snapshot writes only what changed and removes rows gone from the list', () =>
    run(
      Effect.gen(function* () {
        let list = [task('a', 1), task('b', 1)];
        const Projects = Replica.collection('projects', {
          schema: Task,
          id: 'id',
          sync: () =>
            Sync.snapshot<Task>({ fetch: () => Effect.sync(() => list) }),
        });
        const context = yield* Layer.build(
          Projects.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const projects = yield* Projects;
          const mounted = yield* mount(projects.at());
          const view = yield* live<Task>(projects.at());
          yield* eventually(() => expect(view.toArray).toHaveLength(2));
          list = [{ ...task('a', 1), title: 'renamed' }];
          yield* mounted.refresh;
          yield* eventually(() =>
            expect(view.toArray.map(({ id, title }) => [id, title])).toEqual([
              ['a', 'renamed'],
            ]),
          );
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('a partition syncs only its slice, and deleted rows are tombstoned', () =>
    run(
      Effect.gen(function* () {
        const server = backend([task('a', 1, 'p1'), task('b', 2, 'p2')]);
        const asked: Array<string> = [];
        const Tasks = Replica.collection('tasks', {
          schema: Task,
          id: 'id',
          version: (row) => row.updatedAt,
          deleted: (row) => row.title === 'deleted',
          partitions: [
            Partition.by(['projectId'], ({ projectId }) =>
              Sync.oldToNew<Task>({
                fetch: ({ after }) =>
                  Effect.map(server.newer(after), (rows) => {
                    asked.push(String(projectId));
                    return rows.filter((row) => row.projectId === projectId);
                  }),
              }),
            ),
          ],
        });
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const tasks = yield* Tasks;
          const failed = yield* Effect.flip(mount(tasks.at()));
          expect(failed._tag).toBe('ReplicaPlanError');
          const view = yield* live<Task>(tasks.at(), (row) =>
            eq(row.projectId, 'p1'),
          );
          yield* eventually(() =>
            expect(view.toArray.map(({ id }) => id)).toEqual(['a']),
          );
          expect(asked.every((project) => project === 'p1')).toBe(true);
          server.rows.push({ ...task('a', 3, 'p1'), title: 'deleted' });
          const mounted = yield* mount(tasks.at(), [{ projectId: ['p1'] }]);
          yield* mounted.refresh;
          yield* eventually(() => expect(view.toArray).toHaveLength(0));
        }).pipe(Effect.provideContext(context));
      }),
    ));
});

describe('the lifecycle of a partition', () => {
  it('starts nothing until read, and evicts rows after gcTime', () =>
    timed(
      Effect.gen(function* () {
        let fetches = 0;
        const Tasks = Replica.collection('tasks', {
          schema: Task,
          id: 'id',
          gcTime: '1 second',
          sync: () =>
            Sync.snapshot<Task>({
              fetch: () => Effect.sync(() => ((fetches += 1), [task('a', 1)])),
            }),
        });
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const tasks = yield* Tasks;
          const source = tasks.at();
          expect(fetches).toBe(0);
          yield* Effect.scoped(
            Effect.gen(function* () {
              const mounted = yield* mount(source);
              yield* eventually(() =>
                expect(mounted.current().synced).toBe(true),
              );
              expect(source.size).toBe(1);
            }),
          );
          expect(fetches).toBe(1);
          const waiting = yield* Replica.root().inspect.effect.snapshot;
          expect(waiting.partitions.map(({ phase }) => phase)).toEqual([
            'gc-waiting',
          ]);
          expect(source.size).toBe(1);
          yield* TestClock.adjust('1 second');
          yield* eventually(() => expect(source.size).toBe(0));
          const after = yield* Replica.root().inspect.effect.snapshot;
          expect(after.partitions).toEqual([]);
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('backs off 1s, 2s, 4s while failing, keeping the cached rows', () =>
    timed(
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
                  return calls <= 3
                    ? Effect.fail(new Error('offline'))
                    : Effect.succeed([task('a', 1), task('b', 2)]);
                }),
            }),
        });
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          yield* Tasks.effect.upsert([task('a', 1)]);
          const tasks = yield* Tasks;
          const mounted = yield* mount(tasks.at());
          yield* eventually(() => expect(mounted.current().failures).toBe(1));
          expect(tasks.at().size).toBe(1);
          expect(mounted.parts[0]!.status.get().phase).toBe('backing-off');
          yield* TestClock.adjust('999 millis');
          yield* eventually(() => expect(calls).toBe(1));
          yield* TestClock.adjust('1 millis');
          yield* eventually(() => expect(mounted.current().failures).toBe(2));
          yield* TestClock.adjust('2 seconds');
          yield* eventually(() => expect(mounted.current().failures).toBe(3));
          expect(tasks.at().size).toBe(1);
          yield* TestClock.adjust('4 seconds');
          yield* eventually(() => expect(mounted.current().failures).toBe(0));
          expect(tasks.at().size).toBe(2);
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('pauses while the gate is closed', () =>
    run(
      Effect.gen(function* () {
        const online = yield* SubscriptionRef.make(false);
        let calls = 0;
        const Tasks = Replica.collection('tasks', {
          group: AccountGroup,
          schema: Task,
          id: 'id',
          gate: () => SubscriptionRef.changes(online),
          sync: () =>
            Sync.snapshot<Task>({
              fetch: () => Effect.sync(() => ((calls += 1), [task('a', 1)])),
            }),
        });
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const tasks = yield* Tasks;
          const mounted = yield* mount(tasks.at({ account: 'x' }));
          yield* eventually(() => expect(mounted.current().paused).toBe(true));
          expect(calls).toBe(0);
          yield* SubscriptionRef.set(online, true);
          yield* eventually(() =>
            expect(mounted.current()).toMatchObject({
              paused: false,
              synced: true,
            }),
          );
          expect(calls).toBe(1);
          yield* SubscriptionRef.set(online, false);
          yield* eventually(() => expect(mounted.current().paused).toBe(true));
        }).pipe(Effect.provideContext(context));
      }),
    ));
});
