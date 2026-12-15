import 'fake-indexeddb/auto';
import { Effect, Fiber, Stream } from 'effect';
import { describe, expect } from 'vitest';
import { ReplicaIdb } from '../idb.js';
import { live, storageOf, storageSuite } from './suite.js';

storageSuite('ReplicaIdb, two runtimes in one process', () => ({
  tab: (prefix) => ReplicaIdb.layer({ prefix }),
}));

describe('ReplicaIdb', () => {
  live('makes a native index for each index of a table', () =>
    Effect.gen(function* () {
      const storage = yield* storageOf(ReplicaIdb.layer({ prefix: 'native' }));
      yield* storage.open({
        path: 'account/a1/tasks',
        indexes: [['projectId'], ['projectId', 'status']],
      });
      const db = yield* Effect.callback<IDBDatabase>((resume) => {
        const asked = indexedDB.open('replica/native/account/a1/tasks');
        asked.onsuccess = () => resume(Effect.succeed(asked.result));
      });
      const names = [
        ...db.transaction('rows').objectStore('rows').indexNames,
      ].sort();
      db.close();
      expect(names).toEqual(['["projectId","status"]', '["projectId"]']);
    }),
  );

  live('works in one tab with multiTab off', () =>
    Effect.gen(function* () {
      const storage = yield* storageOf(
        ReplicaIdb.layer({ prefix: 'single', multiTab: false }),
      );
      const table = yield* storage.open({ path: 'tasks', indexes: [] });
      yield* table.write({
        put: [{ id: '1', value: 1 }],
        remove: [],
        meta: {},
      });
      expect(yield* storage.lock('sync', table.get('1'))).toEqual({
        id: '1',
        value: 1,
      });
    }),
  );

  live('commits nothing when a later put cannot be stored', () =>
    Effect.gen(function* () {
      const storage = yield* storageOf(
        ReplicaIdb.layer({ prefix: 'clone-error', multiTab: false }),
      );
      const table = yield* storage.open({ path: 'rows', indexes: [] });
      const outcome = yield* Effect.exit(
        table.write({
          put: [
            { id: 'valid', value: 1 },
            { id: 'invalid', value: () => 2 },
          ],
          remove: [],
          meta: {},
        }),
      );
      expect(outcome._tag).toBe('Failure');
      expect(yield* table.get('valid')).toBeUndefined();
    }),
  );

  live('tells other runtimes of every write it commits', () =>
    Effect.gen(function* () {
      const prefix = 'interrupt';
      const first = yield* storageOf(ReplicaIdb.layer({ prefix }));
      const second = yield* storageOf(ReplicaIdb.layer({ prefix }));
      const spec = { path: 'rows', indexes: [] };
      const writer = yield* first.open(spec);
      const listener = yield* second.open(spec);
      const heard: Array<unknown> = [];
      yield* Effect.forkChild(
        Stream.runForEach(listener.changes, (change) =>
          Effect.sync(() => void heard.push(change)),
        ),
        { startImmediately: true },
      );
      for (let at = 0; at < 20; at++) {
        const writing = yield* Effect.forkChild(
          writer.write({
            put: [{ id: `row-${at}`, value: at }],
            remove: [],
            meta: {},
          }),
          { startImmediately: true },
        );
        if (at % 2 === 0) yield* Effect.yieldNow;
        yield* Fiber.interrupt(writing);
      }
      yield* Effect.sleep('50 millis');
      const stored = yield* listener.read();
      expect(heard).toHaveLength(stored.length);
    }),
  );

  live('runs one connect at a time after a versionchange', () =>
    Effect.gen(function* () {
      const storage = yield* storageOf(ReplicaIdb.layer({ prefix: 'once' }));
      const table = yield* storage.open({ path: 'tasks', indexes: [] });
      const name = 'replica/once/tasks';
      const bumped = yield* raw(name, 2);
      bumped.close();
      const opens = counting(name);
      yield* Effect.all(
        Array.from({ length: 5 }, () => table.read()),
        { concurrency: 'unbounded' },
      ).pipe(Effect.ensuring(Effect.sync(opens.stop)));
      expect(opens.count()).toBe(1);
    }),
  );

  live('closes a database that opens after its open was interrupted', () =>
    Effect.gen(function* () {
      const storage = yield* storageOf(ReplicaIdb.layer({ prefix: 'late' }));
      yield* Effect.scoped(storage.open({ path: 'tasks', indexes: [] }));
      const name = 'replica/late/tasks';
      const holder = yield* raw(name);
      const opening = yield* Effect.forkChild(
        Effect.scoped(
          storage.open({ path: 'tasks', indexes: [['projectId']] }),
        ),
      );
      yield* Effect.sleep('30 millis');
      yield* Fiber.interrupt(opening);
      holder.close();
      yield* Effect.sleep('30 millis');
      const deleted = yield* Effect.callback<string>((resume) => {
        const asked = indexedDB.deleteDatabase(name);
        asked.onsuccess = () => resume(Effect.succeed('deleted'));
      }).pipe(
        Effect.timeout('300 millis'),
        Effect.orElseSucceed(() => 'blocked'),
      );
      expect(deleted).toBe('deleted');
    }),
  );
});

const raw = (name: string, version?: number) =>
  Effect.callback<IDBDatabase>((resume) => {
    const asked =
      version === undefined
        ? indexedDB.open(name)
        : indexedDB.open(name, version);
    asked.onsuccess = () => resume(Effect.succeed(asked.result));
  });

const counting = (name: string) => {
  const open = indexedDB.open.bind(indexedDB);
  let count = 0;
  indexedDB.open = (asked: string, version?: number) => {
    if (asked === name) count++;
    return open(asked, version);
  };
  return {
    count: () => count,
    stop: () => {
      indexedDB.open = open;
    },
  };
};
