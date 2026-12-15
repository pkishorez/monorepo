import { Deferred, Effect, Fiber, Layer } from 'effect';
import { describe, expect } from 'vitest';
import { ReplicaStorage } from '../../contract/index.js';
import type { ReplicaStorageShape } from '../../contract/index.js';
import type { StorageDriver } from '../../contract/index.js';
import { memoryDriver, memoryStore } from '../drivers/memory/index.js';
import type { MemoryStore } from '../drivers/memory/index.js';
import { makeStorage } from '../tables/index.js';
import type { Tabs as StorageTabs } from '../tables/index.js';
import { inProcessLocks, memoryTransport, webLocks } from '../tabs/index.js';
import { asyncLockManager } from './fake-locks.js';
import { live, storageOf, storageSuite } from './suite.js';

interface World extends StorageTabs {
  readonly store: MemoryStore;
}

const makeWorld = (): World => ({
  store: memoryStore(),
  locks: inProcessLocks(),
  transport: memoryTransport(),
});

interface Pause {
  readonly reached: Deferred.Deferred<void>;
  readonly go: Deferred.Deferred<void>;
}

interface Tabs {
  readonly tab: (prefix: string) => Layer.Layer<ReplicaStorage>;
  readonly pause: (step: 'open' | 'drop', path: string) => Pause;
}

const pausing = (
  engine: StorageDriver,
  pauses: Map<string, Pause>,
): StorageDriver => {
  const at = (step: string, path: string) =>
    Effect.suspend(() => {
      const pause = pauses.get(`${step} ${path}`);
      if (pause === undefined) return Effect.void;
      pauses.delete(`${step} ${path}`);
      return Effect.andThen(
        Deferred.succeed(pause.reached, undefined),
        Deferred.await(pause.go),
      );
    });
  return {
    ...engine,
    open: (spec) => Effect.andThen(at('open', spec.path), engine.open(spec)),
    drop: (path) => Effect.andThen(at('drop', path), engine.drop(path)),
  };
};

const tabsOver = (world: World): Tabs => {
  const pauses = new Map<string, Pause>();
  return {
    tab: (prefix) =>
      Layer.effect(
        ReplicaStorage,
        Effect.suspend(() =>
          makeStorage(
            pausing(memoryDriver(world.store, prefix), pauses),
            world,
          ),
        ),
      ),
    pause: (step, path) => {
      const pause: Pause = {
        reached: Deferred.makeUnsafe<void>(),
        go: Deferred.makeUnsafe<void>(),
      };
      pauses.set(`${step} ${path}`, pause);
      return pause;
    },
  };
};

const inProcess = () => tabsOver(makeWorld());

const asyncWebLocks = () =>
  tabsOver({ ...makeWorld(), locks: webLocks(asyncLockManager()) });

storageSuite('memory over async Web Locks', () => asyncWebLocks());

const seed = (storage: ReplicaStorageShape, paths: ReadonlyArray<string>) =>
  Effect.scoped(
    Effect.forEach(
      paths,
      (path) =>
        Effect.flatMap(
          storage.open({ path, shape: 'v1', indexes: [] }),
          (table) =>
            table.write({
              put: [{ id: 'x', value: path }],
              remove: [],
              meta: {},
            }),
        ),
      { discard: true },
    ),
  );

const mount = (
  storage: ReplicaStorageShape,
  path: string,
  log: Array<string>,
  name: string,
) =>
  Effect.scoped(
    Effect.gen(function* () {
      const table = yield* storage.open({ path, shape: 'v1', indexes: [] });
      log.push(`${name} opened ${path}`);
      yield* table.removed;
      log.push(`${name} told ${path}`);
      yield* Effect.sleep('10 millis');
      log.push(`${name} closes ${path}`);
    }),
  );

const sorted = (paths: ReadonlyArray<string>) => [...paths].sort();

let next = 0;

const kinds = [
  ['in-process locks, as ReplicaMemory.shared()', inProcess],
  ['async Web Locks', asyncWebLocks],
] as const;

describe.each(kinds)('remove, %s', (_, make) => {
  const two = Effect.gen(function* () {
    const tabs = make();
    const prefix = `remove-${++next}`;
    const a = yield* storageOf(tabs.tab(prefix));
    const b = yield* storageOf(tabs.tab(prefix));
    return { tabs, a, b };
  });

  live('tells a handle that opens as remove begins', () =>
    Effect.gen(function* () {
      const { a, b } = yield* two;
      yield* seed(a, ['tasks']);
      const heard = yield* Deferred.make<void>();
      yield* Effect.forkScoped(
        Effect.scoped(
          Effect.gen(function* () {
            const table = yield* b.open({
              path: 'tasks',
              shape: 'v1',
              indexes: [],
            });
            yield* table.removed;
            yield* Deferred.succeed(heard, undefined);
          }),
        ),
      );
      yield* Effect.sleep('1 millis');
      yield* a.remove('').pipe(Effect.timeout('1 second'));
      expect(yield* Deferred.isDone(heard)).toBe(true);
      expect(yield* a.list('')).toEqual([]);
    }),
  );

  live('waits for an open under way, tells it, then drops it', () =>
    Effect.gen(function* () {
      const { tabs, a, b } = yield* two;
      const log: Array<string> = [];
      const pause = tabs.pause('open', 'x/a/@v1');
      const mounted = yield* Effect.forkScoped(mount(b, 'x/a', log, 'b'));
      yield* Deferred.await(pause.reached);
      const removing = yield* Effect.forkScoped(
        Effect.tap(a.remove('x'), () => Effect.sync(() => log.push('removed'))),
      );
      yield* Effect.sleep('20 millis');
      expect(log).toEqual([]);
      yield* Deferred.succeed(pause.go, undefined);
      yield* Fiber.join(removing).pipe(Effect.timeout('1 second'));
      yield* Fiber.join(mounted);
      expect(log).toEqual([
        'b opened x/a',
        'b told x/a',
        'b closes x/a',
        'removed',
      ]);
      expect(yield* a.list('')).toEqual([]);
    }),
  );

  live('a table opened during the final drop waits until it is done', () =>
    Effect.gen(function* () {
      const { tabs, a, b } = yield* two;
      yield* seed(a, ['x/a']);
      const log: Array<string> = [];
      const pause = tabs.pause('drop', 'x/a/@v1');
      const removing = yield* Effect.forkScoped(
        Effect.tap(a.remove('x'), () => Effect.sync(() => log.push('removed'))),
      );
      yield* Deferred.await(pause.reached);
      const opening = yield* Effect.forkScoped(
        Effect.scoped(
          Effect.gen(function* () {
            const table = yield* b.open({
              path: 'x/b',
              shape: 'v1',
              indexes: [],
            });
            log.push('b opened x/b');
            return yield* table.read();
          }),
        ),
      );
      yield* Effect.sleep('20 millis');
      expect(log).toEqual([]);
      yield* Deferred.succeed(pause.go, undefined);
      yield* Fiber.join(removing).pipe(Effect.timeout('1 second'));
      expect(yield* Fiber.join(opening)).toEqual([]);
      expect(sorted(log)).toEqual(['b opened x/b', 'removed']);
      expect(yield* a.list('')).toEqual(['x/b']);
    }),
  );

  live('a table opened while remove waits is made after it', () =>
    Effect.gen(function* () {
      const { a, b } = yield* two;
      yield* seed(a, ['x/a']);
      const log: Array<string> = [];
      const mounted = yield* Effect.forkScoped(mount(b, 'x/a', log, 'b'));
      yield* Effect.sleep('10 millis');
      const removing = yield* Effect.forkScoped(
        Effect.tap(a.remove('x'), () => Effect.sync(() => log.push('removed'))),
      );
      yield* Effect.sleep('2 millis');
      const seeding = yield* Effect.forkScoped(
        Effect.tap(seed(b, ['x/new', 'y']), () =>
          Effect.sync(() => log.push('seeded')),
        ),
      );
      yield* Fiber.join(removing).pipe(Effect.timeout('1 second'));
      yield* Fiber.join(seeding).pipe(Effect.timeout('1 second'));
      yield* Fiber.join(mounted);
      expect(log.slice(0, 3)).toEqual([
        'b opened x/a',
        'b told x/a',
        'b closes x/a',
      ]);
      expect(sorted(log.slice(3))).toEqual(['removed', 'seeded']);
      expect(sorted(yield* a.list(''))).toEqual(['x/new', 'y']);
    }),
  );

  live('overlapping removes from two runtimes both end', () =>
    Effect.gen(function* () {
      const { tabs, a, b } = yield* two;
      yield* seed(a, ['x/a', 'x/a/b', 'x/b', 'x/c', 'y']);
      const log: Array<string> = [];
      const mounts = yield* Effect.forkScoped(
        Effect.all(
          [
            mount(a, 'x/a/b', log, 'a'),
            mount(b, 'x/a', log, 'b'),
            mount(b, 'x/c', log, 'b'),
          ],
          { concurrency: 'unbounded' },
        ),
      );
      yield* Effect.sleep('10 millis');
      const pause = tabs.pause('drop', 'x/a/@v1');
      const removes = yield* Effect.forkScoped(
        Effect.all([a.remove('x'), b.remove('x/a'), b.remove('x')], {
          concurrency: 'unbounded',
        }),
      );
      yield* Deferred.await(pause.reached);
      yield* Effect.sleep('10 millis');
      yield* Deferred.succeed(pause.go, undefined);
      yield* Fiber.join(removes).pipe(Effect.timeout('1 second'));
      yield* Fiber.join(mounts);
      expect(yield* a.list('')).toEqual(['y']);
      expect(sorted(log.filter((line) => line.includes('told')))).toEqual([
        'a told x/a/b',
        'b told x/a',
        'b told x/c',
      ]);
    }),
  );

  live('waits for a handle mounted in another runtime to close', () =>
    Effect.gen(function* () {
      const { a, b } = yield* two;
      yield* seed(a, ['x/a', 'y']);
      const log: Array<string> = [];
      const mounted = yield* Effect.forkScoped(mount(b, 'x/a', log, 'b'));
      yield* Effect.sleep('10 millis');
      yield* a.remove('x').pipe(Effect.timeout('1 second'));
      log.push('removed');
      yield* Fiber.join(mounted);
      expect(log).toEqual([
        'b opened x/a',
        'b told x/a',
        'b closes x/a',
        'removed',
      ]);
      expect(yield* a.list('')).toEqual(['y']);
    }),
  );
});
