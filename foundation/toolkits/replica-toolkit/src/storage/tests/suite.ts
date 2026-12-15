import { Context, Deferred, Effect, Fiber, Layer, Queue, Stream } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  ReplicaStorage,
  type ReplicaStorageShape,
  type TableChange,
} from '../../contract/index.js';

export interface Tabs {
  readonly tab: (prefix: string) => Layer.Layer<ReplicaStorage, unknown>;
}

let next = 0;

export const live = (
  name: string,
  test: () => Effect.Effect<unknown, unknown, Scope.Scope>,
) => it(name, () => Effect.runPromise(Effect.scoped(test())));

const fresh = (name: string) => `${name}-${Date.now()}-${++next}`;

export const storageOf = (layer: Layer.Layer<ReplicaStorage, unknown>) =>
  Effect.map(Layer.build(layer), (context) =>
    Context.get(context, ReplicaStorage),
  );

export const eventually = <A>(check: () => A) =>
  Effect.gen(function* () {
    for (let tries = 0; ; tries++) {
      try {
        return check();
      } catch (error) {
        if (tries > 200) throw error;
        yield* Effect.sleep('5 millis');
      }
    }
  });

const change = (
  put: TableChange['put'],
  remove: TableChange['remove'] = [],
  meta: TableChange['meta'] = {},
): TableChange => ({ put, remove, meta });

const task = (id: string, projectId: string, status: string) => ({
  id,
  value: { id, projectId, status, title: `Task ${id}` },
});

const seed = (storage: ReplicaStorageShape, paths: ReadonlyArray<string>) =>
  Effect.scoped(
    Effect.forEach(
      paths,
      (path) =>
        Effect.flatMap(
          storage.open({ path, shape: 'v1', indexes: [] }),
          (table) => table.write(change([{ id: 'x', value: { path } }])),
        ),
      { discard: true },
    ),
  );

const changesOf = (table: { readonly changes: Stream.Stream<TableChange> }) =>
  Effect.gen(function* () {
    const queue = yield* Queue.unbounded<TableChange>();
    yield* Effect.forkScoped(
      Stream.runForEach(table.changes, (each) => Queue.offer(queue, each)),
    );
    yield* Effect.sleep('5 millis');
    return queue;
  });

export const idle = (turns: number) =>
  Effect.promise(async () => {
    for (let at = 0; at < turns; at++)
      await new Promise((resolve) => setImmediate(resolve));
  });

export const storageSuite = (name: string, make: () => Tabs) =>
  describe(name, () => {
    live(
      'an open interrupted at any moment leaves nothing after a remove',
      () =>
        Effect.gen(function* () {
          const tabs = make();
          const prefix = fresh('interrupted');
          const user = yield* storageOf(tabs.tab(prefix));
          const other = yield* storageOf(tabs.tab(prefix));
          for (const remover of [user, other])
            for (let turns = 0; turns < 20; turns++) {
              const opening = yield* Effect.forkChild(
                Effect.scoped(
                  Effect.andThen(
                    user.open({
                      path: `t${turns}`,
                      shape: 'v1',
                      indexes: [['projectId']],
                    }),
                    Effect.never,
                  ),
                ),
                { startImmediately: true },
              );
              yield* idle(turns);
              yield* Fiber.interrupt(opening);
              yield* remover.remove('').pipe(Effect.timeout('1 second'));
              yield* idle(20);
              expect([turns, yield* user.list('')]).toEqual([turns, []]);
            }
        }),
    );

    live(
      'keeps each shape of a table apart, until no tab has the old one open',
      () =>
        Effect.gen(function* () {
          const tabs = make();
          const prefix = fresh('shapes');
          const storage = yield* storageOf(tabs.tab(prefix));
          const other = yield* storageOf(tabs.tab(prefix));
          const read = (shape: string) =>
            Effect.scoped(
              Effect.flatMap(
                storage.open({ path: 'tasks', shape, indexes: [] }),
                (table) =>
                  Effect.all({
                    rows: table.read(),
                    cursor: table.meta('cursor'),
                  }),
              ),
            );
          const row = { id: 'x', value: 1 };
          yield* Effect.scoped(
            Effect.gen(function* () {
              const old = yield* other.open({
                path: 'tasks',
                shape: 'v1',
                indexes: [],
              });
              yield* old.write(change([row], [], { cursor: 1 }));
              expect(yield* read('v2')).toEqual({
                rows: [],
                cursor: undefined,
              });
              yield* Effect.sleep('20 millis');
              expect(yield* old.read()).toEqual([row]);
              expect(yield* storage.list('')).toEqual(['tasks']);
            }),
          );
          yield* storage.open({ path: 'tasks', shape: 'v2', indexes: [] });
          yield* Effect.sleep('50 millis');
          expect(yield* read('v1')).toEqual({ rows: [], cursor: undefined });
        }),
    );

    live('reads, filters by an index, gets, removes and keeps meta', () =>
      Effect.scoped(
        Effect.gen(function* () {
          const storage = yield* storageOf(make().tab(fresh('rows')));
          const table = yield* storage.open({
            path: 'account/a1/tasks',
            shape: 'v1',
            indexes: [['projectId'], ['projectId', 'status']],
          });
          yield* table.write(
            change(
              [
                task('t1', 'p1', 'open'),
                task('t2', 'p1', 'done'),
                task('t3', 'p2', 'open'),
              ],
              [],
              { cursor: 3, checkedAt: 100 },
            ),
          );
          expect((yield* table.read()).map((row) => row.id).sort()).toEqual([
            't1',
            't2',
            't3',
          ]);
          const p1 = yield* table.read({
            index: ['projectId'],
            values: [['p1']],
          });
          expect(p1.map((row) => row.id).sort()).toEqual(['t1', 't2']);
          const pairs = yield* table.read({
            index: ['projectId', 'status'],
            values: [
              ['p1', 'open'],
              ['p2', 'open'],
              ['p3', 'open'],
            ],
          });
          expect(pairs.map((row) => row.id).sort()).toEqual(['t1', 't3']);
          expect(yield* table.get('t2')).toEqual(task('t2', 'p1', 'done'));
          expect(yield* table.get('nope')).toBeUndefined();

          yield* table.write(
            change([task('t1', 'p2', 'open')], ['t2'], {
              cursor: 4,
              checkedAt: undefined,
            }),
          );
          expect(yield* table.get('t2')).toBeUndefined();
          const p2 = yield* table.read({
            index: ['projectId'],
            values: [['p2']],
          });
          expect(p2.map((row) => row.id).sort()).toEqual(['t1', 't3']);
          expect(yield* table.meta('cursor')).toBe(4);
          expect(yield* table.meta('checkedAt')).toBeUndefined();
          expect(yield* table.meta('never')).toBeUndefined();
        }),
      ),
    );

    live('keeps rows after the table is closed and opened again', () =>
      Effect.gen(function* () {
        const tabs = make();
        const prefix = fresh('reopen');
        yield* Effect.scoped(
          Effect.gen(function* () {
            const storage = yield* storageOf(tabs.tab(prefix));
            yield* seed(storage, ['a']);
          }),
        );
        yield* Effect.scoped(
          Effect.gen(function* () {
            const storage = yield* storageOf(tabs.tab(prefix));
            const table = yield* storage.open({
              path: 'a',
              shape: 'v1',
              indexes: [['path']],
            });
            expect(yield* table.read()).toEqual([
              { id: 'x', value: { path: 'a' } },
            ]);
            expect(
              yield* table.read({ index: ['path'], values: [['a']] }),
            ).toHaveLength(1);
          }),
        );
      }),
    );

    live('filters on booleans, null and a missing field', () =>
      Effect.gen(function* () {
        const storage = yield* storageOf(make().tab(fresh('kinds')));
        const table = yield* storage.open({
          path: 'kinds',
          shape: 'v1',
          indexes: [['done'], ['owner'], ['rank']],
        });
        yield* table.write(
          change([
            { id: 'a', value: { done: true, owner: 'u1', rank: 1 } },
            { id: 'b', value: { done: false, owner: null, rank: 2 } },
            { id: 'c', value: { done: true, rank: 2 } },
          ]),
        );
        const ids = (rows: ReadonlyArray<{ readonly id: string }>) =>
          rows.map((row) => row.id).sort();
        expect(
          ids(yield* table.read({ index: ['done'], values: [[true]] })),
        ).toEqual(['a', 'c']);
        expect(
          ids(yield* table.read({ index: ['owner'], values: [[null]] })),
        ).toEqual(['b', 'c']);
        expect(
          ids(yield* table.read({ index: ['rank'], values: [[2], [1]] })),
        ).toEqual(['a', 'b', 'c']);
        expect(yield* table.read({ index: ['rank'], values: [] })).toEqual([]);
      }),
    );

    live('adds an index to a table that already has rows', () =>
      Effect.gen(function* () {
        const tabs = make();
        const prefix = fresh('upgrade');
        const storage = yield* storageOf(tabs.tab(prefix));
        yield* Effect.scoped(
          Effect.flatMap(
            storage.open({ path: 'tasks', shape: 'v1', indexes: [] }),
            (t) =>
              t.write(
                change([task('t1', 'p1', 'open'), task('t2', 'p2', 'open')]),
              ),
          ),
        );
        const table = yield* storage.open({
          path: 'tasks',
          shape: 'v1',
          indexes: [['projectId'], ['status', 'projectId']],
        });
        const found = yield* table.read({
          index: ['status', 'projectId'],
          values: [['open', 'p2']],
        });
        expect(found.map((row) => row.id)).toEqual(['t2']);
      }),
    );

    live('lists and removes every table at or below a path', () =>
      Effect.scoped(
        Effect.gen(function* () {
          const storage = yield* storageOf(make().tab(fresh('tree')));
          yield* seed(storage, [
            'accounts',
            'account/a1/computers',
            'account/a1/computer/m1/todos',
            'account/a10/computers',
            'account/a2/computers',
          ]);
          expect([...(yield* storage.list(''))].sort()).toEqual([
            'account/a1/computer/m1/todos',
            'account/a1/computers',
            'account/a10/computers',
            'account/a2/computers',
            'accounts',
          ]);
          expect([...(yield* storage.list('account/a1'))].sort()).toEqual([
            'account/a1/computer/m1/todos',
            'account/a1/computers',
          ]);
          expect(yield* storage.list('account/a1/computers')).toEqual([
            'account/a1/computers',
          ]);
          yield* storage.remove('account/a1');
          expect([...(yield* storage.list(''))].sort()).toEqual([
            'account/a10/computers',
            'account/a2/computers',
            'accounts',
          ]);
          yield* Effect.scoped(
            Effect.gen(function* () {
              const again = yield* storage.open({
                path: 'account/a1/computers',
                shape: 'v1',
                indexes: [],
              });
              expect(yield* again.read()).toEqual([]);
            }),
          );
          yield* storage.remove('');
          expect(yield* storage.list('')).toEqual([]);
        }),
      ),
    );

    live('never sees or removes another prefix', () =>
      Effect.scoped(
        Effect.gen(function* () {
          const tabs = make();
          const name = fresh('iso');
          const a = yield* storageOf(tabs.tab(name));
          const b = yield* storageOf(tabs.tab(`${name}-b`));
          const c = yield* storageOf(tabs.tab(`${name}/c`));
          yield* seed(a, ['tasks', 'x/y']);
          expect(yield* b.list('')).toEqual([]);
          expect(yield* c.list('')).toEqual([]);
          yield* seed(b, ['tasks']);
          yield* b.remove('');
          yield* c.remove('');
          expect([...(yield* a.list(''))].sort()).toEqual(['tasks', 'x/y']);
          const table = yield* a.open({
            path: 'tasks',
            shape: 'v1',
            indexes: [],
          });
          expect(yield* table.read()).toHaveLength(1);
        }),
      ),
    );

    live('tells every other runtime of a write, and not its own', () =>
      Effect.scoped(
        Effect.gen(function* () {
          const tabs = make();
          const prefix = fresh('changes');
          const a = yield* storageOf(tabs.tab(prefix));
          const b = yield* storageOf(tabs.tab(prefix));
          const inA = yield* a.open({
            path: 'tasks',
            shape: 'v1',
            indexes: [],
          });
          const inB = yield* b.open({
            path: 'tasks',
            shape: 'v1',
            indexes: [],
          });
          const other = yield* b.open({
            path: 'other',
            shape: 'v1',
            indexes: [],
          });
          const heardA = yield* changesOf(inA);
          const heardB = yield* changesOf(inB);
          const heardOther = yield* changesOf(other);
          const written = change([task('t1', 'p1', 'open')], [], {
            cursor: 1,
          });
          yield* inA.write(written);
          const got = yield* Queue.take(heardB);
          expect(got).toEqual(written);
          expect(yield* inB.get('t1')).toEqual(task('t1', 'p1', 'open'));
          yield* Effect.sleep('20 millis');
          expect(yield* Queue.size(heardA)).toBe(0);
          expect(yield* Queue.size(heardOther)).toBe(0);
        }),
      ),
    );

    live('sends a topic to every other runtime, and not its own', () =>
      Effect.scoped(
        Effect.gen(function* () {
          const tabs = make();
          const prefix = fresh('topic');
          const a = yield* storageOf(tabs.tab(prefix));
          const b = yield* storageOf(tabs.tab(prefix));
          const elsewhere = yield* storageOf(tabs.tab(`${prefix}-x`));
          const inA = yield* Queue.unbounded<unknown>();
          const inB = yield* Queue.unbounded<unknown>();
          const inElsewhere = yield* Queue.unbounded<unknown>();
          yield* Effect.forkScoped(
            Stream.runForEach(a.broadcast.listen('hello'), (m) =>
              Queue.offer(inA, m),
            ),
          );
          yield* Effect.forkScoped(
            Stream.runForEach(b.broadcast.listen('hello'), (m) =>
              Queue.offer(inB, m),
            ),
          );
          yield* Effect.forkScoped(
            Stream.runForEach(elsewhere.broadcast.listen('hello'), (m) =>
              Queue.offer(inElsewhere, m),
            ),
          );
          yield* Effect.sleep('5 millis');
          yield* a.broadcast.send('hello', { from: 'a' });
          yield* a.broadcast.send('other', { from: 'a' });
          expect(yield* Queue.take(inB)).toEqual({ from: 'a' });
          yield* Effect.sleep('20 millis');
          expect(yield* Queue.size(inA)).toBe(0);
          expect(yield* Queue.size(inB)).toBe(0);
          expect(yield* Queue.size(inElsewhere)).toBe(0);
        }),
      ),
    );

    live('remove waits until every runtime has closed the table', () =>
      Effect.scoped(
        Effect.gen(function* () {
          const tabs = make();
          const prefix = fresh('handshake');
          const a = yield* storageOf(tabs.tab(prefix));
          const b = yield* storageOf(tabs.tab(prefix));
          yield* seed(a, ['account/a1/tasks', 'account/a2/tasks']);
          const log: Array<string> = [];
          const opened = yield* Deferred.make<void>();
          const keeper = yield* Effect.forkScoped(
            Effect.scoped(
              Effect.gen(function* () {
                const kept = yield* b.open({
                  path: 'account/a2/tasks',
                  shape: 'v1',
                  indexes: [],
                });
                const table = yield* b.open({
                  path: 'account/a1/tasks',
                  shape: 'v1',
                  indexes: [],
                });
                yield* Deferred.succeed(opened, undefined);
                yield* table.removed;
                log.push('b heard');
                yield* Effect.sleep('30 millis');
                log.push('b closes');
                return kept;
              }),
            ),
          );
          yield* Deferred.await(opened);
          yield* a.remove('account/a1');
          log.push('a removed');
          yield* Fiber.join(keeper);
          expect(log).toEqual(['b heard', 'b closes', 'a removed']);
          expect(yield* a.list('')).toEqual(['account/a2/tasks']);
        }),
      ),
    );

    live('remove does not finish while a runtime keeps the table open', () =>
      Effect.scoped(
        Effect.gen(function* () {
          const tabs = make();
          const prefix = fresh('stuck');
          const a = yield* storageOf(tabs.tab(prefix));
          const b = yield* storageOf(tabs.tab(prefix));
          const held = yield* b.open({
            path: 'tasks',
            shape: 'v1',
            indexes: [],
          });
          yield* held.write(change([task('t1', 'p1', 'open')]));
          const removing = yield* Effect.forkScoped(a.remove(''));
          yield* Effect.sleep('50 millis');
          expect(removing.pollUnsafe()).toBeUndefined();
          yield* Fiber.interrupt(removing);
          expect(yield* held.read()).toHaveLength(1);
        }),
      ),
    );

    live('hands the lock to a waiting runtime when the holder ends', () =>
      Effect.scoped(
        Effect.gen(function* () {
          const tabs = make();
          const prefix = fresh('lock');
          const a = yield* storageOf(tabs.tab(prefix));
          const b = yield* storageOf(tabs.tab(prefix));
          const log: Array<string> = [];
          const holding = yield* Deferred.make<void>();
          const finish = yield* Deferred.make<void>();
          const leader = yield* Effect.forkScoped(
            a.lock(
              'sync/tasks',
              Effect.gen(function* () {
                log.push('a leads');
                yield* Deferred.succeed(holding, undefined);
                yield* Deferred.await(finish);
                log.push('a ends');
              }),
              Effect.sync(() => log.push('a waits')),
            ),
          );
          yield* Deferred.await(holding);
          const follower = yield* Effect.forkScoped(
            b.lock(
              'sync/tasks',
              Effect.sync(() => log.push('b leads')),
              Effect.sync(() => log.push('b waits')),
            ),
          );
          yield* eventually(() => expect(log).toContain('b waits'));
          yield* Effect.sleep('20 millis');
          expect(log).toEqual(['a leads', 'b waits']);
          yield* Deferred.succeed(finish, undefined);
          yield* Fiber.join(leader);
          yield* Fiber.join(follower);
          expect(log).toEqual(['a leads', 'b waits', 'a ends', 'b leads']);
        }),
      ),
    );

    live('hands the lock over when the holder is interrupted', () =>
      Effect.scoped(
        Effect.gen(function* () {
          const tabs = make();
          const prefix = fresh('lock-int');
          const a = yield* storageOf(tabs.tab(prefix));
          const b = yield* storageOf(tabs.tab(prefix));
          const other = yield* storageOf(tabs.tab(`${prefix}-other`));
          const holding = yield* Deferred.make<void>();
          const leader = yield* Effect.forkScoped(
            a.lock(
              'sync',
              Effect.andThen(
                Deferred.succeed(holding, undefined),
                Effect.never,
              ),
            ),
          );
          yield* Deferred.await(holding);
          expect(yield* other.lock('sync', Effect.succeed('free'))).toBe(
            'free',
          );
          const follower = yield* Effect.forkScoped(
            b.lock('sync', Effect.succeed('b')),
          );
          yield* Effect.sleep('20 millis');
          expect(follower.pollUnsafe()).toBeUndefined();
          yield* Fiber.interrupt(leader);
          expect(yield* Fiber.join(follower)).toBe('b');
        }),
      ),
    );

    live('memoises local state per runtime', () =>
      Effect.scoped(
        Effect.gen(function* () {
          const tabs = make();
          const prefix = fresh('local');
          const a = yield* storageOf(tabs.tab(prefix));
          const b = yield* storageOf(tabs.tab(prefix));
          const first = a.local('tx', () => ({ list: [] as Array<string> }));
          first.list.push('t1');
          expect(a.local('tx', () => ({ list: [] as Array<string> }))).toBe(
            first,
          );
          expect(
            b.local('tx', () => ({ list: [] as Array<string> })).list,
          ).toEqual([]);
        }),
      ),
    );
  });
