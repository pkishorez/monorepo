import {
  Effect,
  Fiber,
  Layer,
  Schema,
  SchemaTransformation,
  Stream,
} from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import { ReplicaStorage } from '../../../contract/index.js';
import { ReplicaMemory } from '../../../storage/memory.js';
import { Replica } from '../../../index.js';
import { Partition, Sync } from '../index.js';
import {
  AccountGroup,
  ComputerGroup,
  RootGroup,
  Task,
  eq,
  eventually,
  live,
  memory,
  run,
  tick,
  timed,
} from './fixtures.js';
import { mount } from './fixtures.js';

const Flat = Schema.Struct({
  id: Schema.String,
  projectId: Schema.String,
  assigneeId: Schema.String,
  updatedAt: Schema.Number,
});
type Flat = typeof Flat.Type;

const Envelope = Schema.Struct({
  value: Schema.Struct({
    id: Schema.String,
    projectId: Schema.String,
    assigneeId: Schema.String,
  }),
  meta: Schema.Struct({ updatedAt: Schema.Number }),
});

const Wrapped = Envelope.pipe(
  Schema.decodeTo(
    Schema.toType(Flat),
    SchemaTransformation.transform({
      decode: (envelope: typeof Envelope.Type) => ({
        ...envelope.value,
        updatedAt: envelope.meta.updatedAt,
      }),
      encode: ({ updatedAt, ...value }: Flat) => ({
        value,
        meta: { updatedAt },
      }),
    }),
  ),
);

const flat = (
  id: string,
  updatedAt: number,
  projectId = 'p1',
  assigneeId = 'u1',
): Flat => ({ id, projectId, assigneeId, updatedAt });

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

describe('a live table', () => {
  it('reads a partition from disk when the schema encodes its fields elsewhere', () =>
    run(
      Effect.gen(function* () {
        const world = ReplicaMemory.shared();
        let online = true;
        const define = () =>
          Replica.collection('tasks', {
            schema: Wrapped,
            id: 'id',
            version: (row) => row.updatedAt,
            partitions: [
              Partition.by(['projectId'], () =>
                Sync.oldToNew<Flat>({
                  fetch: ({ after }) =>
                    !online
                      ? Effect.never
                      : Effect.succeed(after === null ? [flat('a', 1)] : []),
                }),
              ),
            ],
          });
        const First = define();
        const first = yield* Layer.build(
          First.layer.pipe(Layer.provideMerge(world.layer())),
        );
        yield* Effect.gen(function* () {
          const tasks = yield* First;
          const view = yield* live<Flat>(tasks.at(), (row) =>
            eq(row.projectId, 'p1'),
          );
          yield* eventually(() => expect(view.toArray).toHaveLength(1));
        }).pipe(Effect.provideContext(first));
        online = false;
        const Second = define();
        const second = yield* Layer.build(
          Second.layer.pipe(Layer.provideMerge(world.layer())),
        );
        yield* Effect.gen(function* () {
          const tasks = yield* Second;
          const view = yield* live<Flat>(tasks.at(), (row) =>
            eq(row.projectId, 'p1'),
          );
          yield* eventually(() =>
            expect(view.toArray.map((row) => row.id)).toEqual(['a']),
          );
        }).pipe(Effect.provideContext(second));
      }),
    ));

  it("removes only the rows still in a snapshot's own partition", () =>
    run(
      Effect.gen(function* () {
        let row = flat('t', 1, 'p1', 'u1');
        const Tasks = Replica.collection('tasks', {
          schema: Flat,
          id: 'id',
          version: (each) => each.updatedAt,
          partitions: [
            Partition.by(['projectId'], ({ projectId }) =>
              Sync.snapshot<Flat>({
                fetch: () =>
                  Effect.sync(() => (row.projectId === projectId ? [row] : [])),
              }),
            ),
            Partition.by(['assigneeId'], ({ assigneeId }) =>
              Sync.oldToNew<Flat>({
                fetch: ({ after }) =>
                  Effect.sync(() =>
                    row.assigneeId === assigneeId &&
                    (after === null || row.updatedAt > after.updatedAt)
                      ? [row]
                      : [],
                  ),
              }),
            ),
          ],
        });
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const tasks = yield* Tasks;
          const byProject = yield* live<Flat>(tasks.at(), (each) =>
            eq(each.projectId, 'p1'),
          );
          const byUser = yield* live<Flat>(tasks.at(), (each) =>
            eq(each.assigneeId, 'u1'),
          );
          yield* eventually(() => expect(byUser.toArray).toHaveLength(1));
          yield* eventually(() => expect(byProject.toArray).toHaveLength(1));
          row = flat('t', 2, 'p2', 'u1');
          const user = yield* mount(tasks.at(), [{ assigneeId: ['u1'] }]);
          yield* user.refresh;
          yield* eventually(() =>
            expect(byUser.toArray[0]?.projectId).toBe('p2'),
          );
          const project = yield* mount(tasks.at(), [{ projectId: ['p1'] }]);
          yield* project.refresh;
          yield* eventually(() => expect(byProject.toArray).toHaveLength(0));
          yield* pause;
          expect(byUser.toArray.map((each) => each.projectId)).toEqual(['p2']);
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('keeps a mounted reader alive through a clear', () =>
    run(
      Effect.gen(function* () {
        const Accounts = Replica.collection('accounts', {
          schema: Flat,
          id: 'id',
        });
        const context = yield* Layer.build(
          Accounts.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const accounts = yield* Accounts;
          const view = yield* live<Flat>(accounts.at());
          yield* Accounts.effect.upsert([flat('1', 1)]);
          yield* eventually(() => expect(view.toArray).toHaveLength(1));
          yield* RootGroup.effect.clear();
          expect(view.toArray).toHaveLength(0);
          yield* Accounts.effect.upsert([flat('2', 1)]);
          yield* eventually(() =>
            expect(view.toArray.map((row) => row.id)).toEqual(['2']),
          );
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('syncs again for a mounted reader after a clear', () =>
    run(
      Effect.gen(function* () {
        let fetches = 0;
        const Tasks = Replica.collection('tasks', {
          group: AccountGroup,
          schema: Flat,
          id: 'id',
          sync: () =>
            Sync.snapshot<Flat>({
              fetch: () =>
                Effect.sync(() => {
                  fetches += 1;
                  return [flat(`v${fetches}`, fetches)];
                }),
            }),
        });
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const tasks = yield* Tasks;
          const view = yield* live<Flat>(tasks.at({ account: 'a' }));
          yield* eventually(() => expect(view.toArray).toHaveLength(1));
          yield* AccountGroup.effect.clear({ account: 'a' });
          yield* eventually(() =>
            expect(view.toArray.map((row) => row.id)).toEqual(['v2']),
          );
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('a clear during an open waits for it and closes what it opened', () =>
    run(
      Effect.gen(function* () {
        let opened = 0;
        let closed = 0;
        const slow = Layer.effect(
          ReplicaStorage,
          Effect.map(ReplicaStorage, (storage) => ({
            ...storage,
            open: (spec: Parameters<typeof storage.open>[0]) =>
              Effect.delay(storage.open(spec), '10 millis').pipe(
                Effect.tap(() =>
                  Effect.addFinalizer(() =>
                    Effect.sync(() => void (closed += 1)),
                  ),
                ),
                Effect.tap(() => Effect.sync(() => void (opened += 1))),
              ),
          })),
        ).pipe(Layer.provide(memory()));
        const Accounts = Replica.collection('accounts', {
          schema: Flat,
          id: 'id',
        });
        const context = yield* Layer.build(
          Accounts.layer.pipe(Layer.provideMerge(slow)),
        );
        yield* Effect.gen(function* () {
          const accounts = yield* Accounts;
          const view = yield* live<Flat>(accounts.at());
          const first = yield* Effect.forkChild(
            Accounts.effect.upsert([flat('1', 1)]),
            { startImmediately: true },
          );
          yield* RootGroup.effect.clear();
          yield* Fiber.join(first);
          expect(closed).toBe(opened);
          yield* Accounts.effect.upsert([flat('2', 1)]);
          yield* eventually(() =>
            expect(view.toArray.map((row) => row.id)).toEqual(['2']),
          );
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('never puts a row over a newer version of it', () =>
    run(
      Effect.gen(function* () {
        const world = ReplicaMemory.shared();
        const Tasks = Replica.collection('tasks', {
          schema: Flat,
          id: 'id',
          version: (row) => row.updatedAt,
        });
        const tab = () =>
          Layer.build(Tasks.layer.pipe(Layer.provideMerge(world.layer())));
        const first = yield* tab();
        const second = yield* tab();
        const views = yield* Effect.all([
          live<Flat>(Effect.runSync(Effect.provideContext(Tasks, first)).at()),
          live<Flat>(Effect.runSync(Effect.provideContext(Tasks, second)).at()),
        ]);
        yield* Tasks.effect
          .upsert([flat('a', 5)])
          .pipe(Effect.provideContext(first));
        yield* Tasks.effect
          .upsert([flat('a', 4, 'p-old')])
          .pipe(Effect.provideContext(second));
        yield* Tasks.effect
          .upsert([flat('a', 3, 'p-older')])
          .pipe(Effect.provideContext(first));
        yield* pause;
        for (const view of views)
          expect(view.toArray.map((row) => row.updatedAt)).toEqual([5]);
        yield* Tasks.effect
          .upsert([flat('a', 5, 'p-same')])
          .pipe(Effect.provideContext(first));
        yield* eventually(() =>
          expect(views[1].toArray.map((row) => row.projectId)).toEqual([
            'p-same',
          ]),
        );
      }),
    ));

  it('drops a source and its view once its last partition is evicted', () =>
    run(
      Effect.gen(function* () {
        const Tasks = Replica.collection('tasks', {
          group: AccountGroup,
          schema: Task,
          id: 'id',
          gcTime: '5 millis',
        });
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const tasks = yield* Tasks;
          const source = tasks.at({ account: 'a' });
          expect(tasks.at({ account: 'a' })).toBe(source);
          yield* Effect.scoped(mount(source));
          yield* eventually(() =>
            expect(tasks.at({ account: 'a' })).not.toBe(source),
          );
          yield* Tasks.effect.upsert({ account: 'a' }, [task('t', 1)]);
          const again = yield* live<Task>(source);
          yield* eventually(() => expect(again.toArray).toHaveLength(1));
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('frees a table that is not persisted once its last partition is evicted', () =>
    run(
      Effect.gen(function* () {
        let fetches = 0;
        const Profile = Replica.single('profile', {
          schema: Schema.Struct({ name: Schema.String }),
          persist: false,
          staleTime: '1 hour',
          gcTime: '5 millis',
          fetch: () => Effect.sync(() => ({ name: `n${++fetches}` })),
        });
        const context = yield* Layer.build(
          Profile.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const first = yield* Profile.effect.snapshot({});
          expect(first).toMatchObject({ value: { name: 'n1' } });
          const profile = yield* Profile;
          const source = profile.at({});
          yield* eventually(() => expect(profile.at({})).not.toBe(source));
          const second = yield* Profile.effect.snapshot({});
          expect(second).toMatchObject({ value: { name: 'n2' } });
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('forgets idle tables of every kind once their partitions are evicted', () =>
    run(
      Effect.gen(function* () {
        const Memo = Replica.single('memo', {
          group: AccountGroup,
          schema: Schema.Struct({ name: Schema.String }),
          persist: false,
          gcTime: '0 millis',
          fetch: ({ account }) => Effect.succeed({ name: account }),
        });
        const Kept = Replica.single('kept', {
          group: AccountGroup,
          schema: Schema.Struct({ name: Schema.String }),
          gcTime: '0 millis',
          fetch: ({ account }) => Effect.succeed({ name: account }),
        });
        const context = yield* Layer.build(
          Layer.mergeAll(Memo.layer, Kept.layer).pipe(
            Layer.provideMerge(memory()),
          ),
        );
        yield* Effect.gen(function* () {
          for (const account of ['a', 'b', 'c']) {
            yield* Memo.effect.prefetch({ account });
            yield* Kept.effect.prefetch({ account });
          }
          const inspected = () =>
            Effect.runSync(
              RootGroup.inspect.effect.snapshot.pipe(
                Effect.provideContext(context),
              ),
            );
          yield* eventually(() =>
            expect(inspected().partitions).toHaveLength(0),
          );
          const after = inspected();
          expect(after.branches).toEqual([
            'account/a/kept',
            'account/b/kept',
            'account/c/kept',
          ]);
          expect(yield* Memo.effect.snapshot({ account: 'a' })).toMatchObject({
            value: { name: 'a' },
          });
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('a shape change drops only its own table, not a child group of the same name', () =>
    run(
      Effect.gen(function* () {
        const world = ReplicaMemory.shared();
        const Todos = Replica.collection('todos', {
          group: ComputerGroup,
          schema: Task,
          id: 'id',
        });
        const Computers = (schema: Schema.Codec<any, any>) =>
          Replica.collection('computer', {
            group: AccountGroup,
            schema,
            id: 'id',
          });
        const Old = Computers(Schema.Struct({ id: Schema.String }));
        const first = yield* Layer.build(
          Layer.mergeAll(Todos.layer, Old.layer).pipe(
            Layer.provideMerge(world.layer()),
          ),
        );
        yield* Effect.gen(function* () {
          yield* Todos.effect.upsert({ account: 'a', computer: 'mac' }, [
            task('t1', 1),
          ]);
          yield* Old.effect.upsert({ account: 'a' }, [{ id: 'mac' }]);
        }).pipe(Effect.provideContext(first));
        const New = Computers(
          Schema.Struct({ id: Schema.String, name: Schema.String }),
        );
        const second = yield* Layer.build(
          Layer.mergeAll(Todos.layer, New.layer).pipe(
            Layer.provideMerge(world.layer()),
          ),
        );
        yield* Effect.gen(function* () {
          const computers = yield* New;
          const listed = yield* live<{ id: string }>(
            computers.at({ account: 'a' }),
          );
          yield* pause;
          expect(listed.toArray).toEqual([]);
          const todos = yield* Todos;
          const kept = yield* live<Task>(
            todos.at({ account: 'a', computer: 'mac' }),
          );
          yield* eventually(() =>
            expect(kept.toArray.map((row) => row.id)).toEqual(['t1']),
          );
        }).pipe(Effect.provideContext(second));
      }),
    ));

  it('inspect skips identical values and lists storage only when tables change', () =>
    run(
      Effect.gen(function* () {
        let lists = 0;
        const counted = Layer.effect(
          ReplicaStorage,
          Effect.map(ReplicaStorage, (storage) => ({
            ...storage,
            list: (under: string) =>
              Effect.suspend(() => {
                lists += 1;
                return storage.list(under);
              }),
          })),
        ).pipe(Layer.provide(memory()));
        const Tasks = Replica.collection('tasks', { schema: Task, id: 'id' });
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(counted)),
        );
        yield* Effect.gen(function* () {
          yield* Tasks.effect.upsert([task('a', 1)]);
          const tasks = yield* Tasks;
          yield* Effect.scoped(mount(tasks.at()));
          const seen: Array<unknown> = [];
          yield* Effect.forkScoped(
            Stream.runForEach(RootGroup.inspect.effect.stream, (value) =>
              Effect.sync(() => void seen.push(value)),
            ),
          );
          yield* eventually(() => expect(seen).toHaveLength(1));
          const before = lists;
          for (let at = 0; at < 5; at++)
            yield* Tasks.effect.upsert([task('a', 1)]);
          yield* pause;
          expect(seen).toHaveLength(1);
          expect(lists).toBe(before);
        }).pipe(Effect.provideContext(context));
      }),
    ));
});

describe('a sync run', () => {
  it('keeps backing off while catchUp works and subscribe fails', () =>
    timed(
      Effect.gen(function* () {
        let fetches = 0;
        const Tasks = Replica.collection('tasks', {
          schema: Task,
          id: 'id',
          sync: () =>
            Sync.oldToNew<Task>({
              fetch: ({ after }) =>
                Effect.sync(() => {
                  fetches += 1;
                  return after === null ? [task('a', 1)] : [];
                }),
              subscribe: () => Stream.fail(new Error('socket closed')),
            }),
        });
        const context = yield* Layer.build(
          Tasks.layer.pipe(Layer.provideMerge(memory())),
        );
        yield* Effect.gen(function* () {
          const tasks = yield* Tasks;
          const mounted = yield* mount(tasks.at());
          const failures: Array<number> = [];
          yield* Effect.forkScoped(
            Stream.runForEach(mounted.status, (status) =>
              Effect.sync(() => void failures.push(status.failures)),
            ),
          );
          yield* eventually(() => expect(mounted.current().failures).toBe(1));
          const first = fetches;
          yield* TestClock.adjust('1 second');
          yield* eventually(() => expect(mounted.current().failures).toBe(2));
          yield* TestClock.adjust('1 second');
          yield* pause;
          expect(fetches).toBe(first + 1);
          yield* TestClock.adjust('1 second');
          yield* eventually(() => expect(mounted.current().failures).toBe(3));
          const after = failures.slice(failures.indexOf(1));
          expect(after).not.toContain(0);
        }).pipe(Effect.provideContext(context));
      }),
    ));
});
