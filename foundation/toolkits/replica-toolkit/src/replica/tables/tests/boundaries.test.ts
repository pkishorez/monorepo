import { Deferred, Effect, Layer, Schema, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  ReplicaStorage,
  ReplicaStorageError,
} from '../../../contract/index.js';
import { ReplicaMemory } from '../../../storage/memory.js';
import { Replica } from '../../../index.js';
import { Sync } from '../index.js';
import { Task, eventually, memory, run, tick } from './fixtures.js';
import { mount, refreshed as refreshDone } from './fixtures.js';

const Name = Schema.Struct({ name: Schema.String });

const task = (id: string, updatedAt: number): Task => ({
  id,
  projectId: 'p1',
  assigneeId: 'u1',
  title: id,
  updatedAt,
});

const pause = Effect.gen(function* () {
  for (let at = 0; at < 20; at++) yield* tick;
});

const within = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.raceFirst(
    effect,
    Effect.as(Effect.sleep('1 second'), 'timed out' as const),
  );

describe('the boundaries between owners', () => {
  it('a cachedOnly read never waits on sync: an empty one settles with no fetch', () =>
    run(
      Effect.gen(function* () {
        let fetches = 0;
        const Tasks = Replica.collection('tasks', {
          schema: Task,
          id: 'id',
          sync: () =>
            Sync.snapshot<Task>({
              fetch: () =>
                Effect.sync(() => {
                  fetches += 1;
                  return [];
                }),
            }),
        });
        const Cached = Replica.query('cached', {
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
        const first = yield* within(
          Cached.effect.stream({}).pipe(
            Stream.filter((result) => result._tag !== 'Pending'),
            Stream.runHead,
          ),
        ).pipe(Effect.provideContext(context));
        expect(first).toMatchObject({ value: { _tag: 'Success', value: [] } });
        const snapshot = yield* within(Cached.effect.snapshot({})).pipe(
          Effect.provideContext(context),
        );
        expect(snapshot).toMatchObject({ _tag: 'Success', value: [], at: 0 });
        expect(fetches).toBe(0);
        yield* within(All.effect.snapshot({})).pipe(
          Effect.provideContext(context),
        );
        const fetched = yield* within(Cached.effect.snapshot({})).pipe(
          Effect.provideContext(context),
        );
        expect(fetched).toMatchObject({ _tag: 'Success', value: [] });
        expect(
          fetched !== 'timed out' && 'at' in fetched && fetched.at,
        ).toBeGreaterThan(0);
        expect(fetches).toBe(1);
      }),
    ));

  it('a fresh Single read in a second tab is neither fetching nor stale', () =>
    run(
      Effect.gen(function* () {
        let fetches = 0;
        const Profile = Replica.single('profile', {
          schema: Name,
          staleTime: '1 hour',
          fetch: () => Effect.sync(() => ({ name: `n${++fetches}` })),
        });
        const world = ReplicaMemory.shared();
        const tab = () =>
          Layer.build(Profile.layer.pipe(Layer.provideMerge(world.layer())));
        const first = yield* tab();
        const seen: Array<unknown> = [];
        yield* Effect.forkScoped(
          Stream.runForEach(Profile.effect.stream({}), (result) =>
            Effect.sync(() => void seen.push(result)),
          ).pipe(Effect.provideContext(first)),
        );
        yield* eventually(() =>
          expect(seen.at(-1)).toMatchObject({
            _tag: 'Success',
            fetching: false,
          }),
        );
        yield* Effect.sleep('5 millis');
        const second = yield* tab();
        const read = yield* within(
          Profile.effect.stream({}).pipe(
            Stream.filter((result) => result._tag !== 'Pending'),
            Stream.runHead,
          ),
        ).pipe(Effect.provideContext(second));
        expect(read).toMatchObject({
          value: {
            _tag: 'Success',
            value: { name: 'n1' },
            fetching: false,
            stale: false,
          },
        });
        expect(fetches).toBe(1);
      }),
    ));

  it('a refresh asked with no reader is kept after its lease is collected', () =>
    run(
      Effect.gen(function* () {
        let fetches = 0;
        const Profile = Replica.single('profile', {
          schema: Name,
          staleTime: '1 hour',
          gcTime: 0,
          fetch: () => Effect.sync(() => ({ name: `n${++fetches}` })),
        });
        const Shown = Replica.query('shown', {
          requires: { profile: Profile },
          query:
            (_args, { profile }) =>
            (q) =>
              q.from({ profile: profile.at({}) }),
        });
        const context = yield* Layer.build(
          Profile.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          expect(yield* Profile.effect.snapshot({})).toMatchObject({
            value: { name: 'n1' },
          });
          yield* pause;
          yield* Shown.effect.refresh({});
          yield* pause;
          expect(yield* Profile.effect.snapshot({})).toMatchObject({
            value: { name: 'n2' },
          });
          expect(fetches).toBe(2);
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('waiting for a refresh does not take a save made before it is done', () =>
    run(
      Effect.gen(function* () {
        const held = yield* Deferred.make<void>();
        let refreshed = false;
        const Tasks = Replica.collection('tasks', {
          schema: Task,
          id: 'id',
          version: (row) => row.updatedAt,
          sync: () =>
            Sync.oldToNew<Task>({
              fetch: ({ after }) =>
                Effect.gen(function* () {
                  if (after === null) return [task('a', 1)];
                  if (after.updatedAt === 1)
                    return refreshed ? [task('b', 2)] : [];
                  yield* Deferred.await(held);
                  return [];
                }),
            }),
        });
        const world = ReplicaMemory.shared();
        const tab = () =>
          Layer.build(Tasks.layer.pipe(Layer.provideMerge(world.layer())));
        const leader = yield* tab();
        const follower = yield* tab();
        const open = (context: typeof leader) =>
          Effect.flatMap(Tasks, (tasks) =>
            Effect.map(mount(tasks.at()), (mounted) => ({
              tasks,
              mounted,
            })),
          ).pipe(Effect.provideContext(context));
        const one = yield* open(leader);
        yield* eventually(() =>
          expect(one.mounted.current()).toMatchObject({
            synced: true,
            fetching: false,
          }),
        );
        const two = yield* open(follower);
        yield* eventually(() =>
          expect(two.mounted.parts[0]!.status.get().following).toBe(true),
        );
        refreshed = true;
        let done = false;
        yield* Effect.forkScoped(
          refreshDone(two.tasks.at()).pipe(
            Effect.andThen(Effect.sync(() => void (done = true))),
          ),
        );
        yield* eventually(() => expect(two.tasks.at().size).toBe(2));
        yield* pause;
        expect(done).toBe(false);
        yield* Deferred.succeed(held, undefined);
        yield* eventually(() => expect(done).toBe(true));
      }),
    ));

  it('a failed open closes what it opened', () =>
    run(
      Effect.gen(function* () {
        let opened = 0;
        let closed = 0;
        const failing = Layer.effect(
          ReplicaStorage,
          Effect.map(ReplicaStorage, (storage) => ({
            ...storage,
            open: (spec: Parameters<typeof storage.open>[0]) =>
              storage.open(spec).pipe(
                Effect.tap(() =>
                  Effect.addFinalizer(() =>
                    Effect.sync(() => void (closed += 1)),
                  ),
                ),
                Effect.tap(() => Effect.sync(() => void (opened += 1))),
                Effect.andThen(
                  Effect.fail(
                    new ReplicaStorageError({ message: 'not opened' }),
                  ),
                ),
              ),
          })),
        ).pipe(Layer.provide(memory()));
        const Accounts = Replica.collection('accounts', {
          schema: Task,
          id: 'id',
        });
        const context = yield* Layer.build(
          Accounts.layer.pipe(Layer.provideMerge(failing)),
        );
        for (let at = 0; at < 3; at++)
          yield* Effect.flip(
            Accounts.effect
              .upsert([task(`t${at}`, at)])
              .pipe(Effect.provideContext(context)),
          );
        expect(opened).toBe(3);
        expect(closed).toBe(3);
      }),
    ));
});
