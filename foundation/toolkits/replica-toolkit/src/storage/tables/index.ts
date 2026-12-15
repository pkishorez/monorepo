import { Effect, Queue, Scope, Stream } from 'effect';
import type { Cause } from 'effect';
import type {
  ReplicaStorageShape,
  StorageDriver,
  TableChange,
  TableSpec,
} from '../../contract/index.js';
import { isUnder, makeHandles } from './handles.js';
import { exclusive, held, holding } from './locks.js';
import type { Locks } from './locks.js';

type Message =
  | {
      readonly _tag: 'Change';
      readonly path: string;
      readonly change: TableChange;
    }
  | { readonly _tag: 'Removed'; readonly under: string }
  | {
      readonly _tag: 'Topic';
      readonly topic: string;
      readonly message: unknown;
    };

export const scopeOf = (prefix: string): string =>
  `replica/${encodeURIComponent(prefix)}`;

const shaped = (path: string, shape: string): string => `${path}/@${shape}`;

const unshaped = (path: string): string => path.replace(/\/@[^/]*$/, '');

const ancestorsOf = (path: string): ReadonlyArray<string> => {
  const parts = path === '' ? [] : path.split('/');
  return ['', ...parts.map((_, at) => parts.slice(0, at + 1).join('/'))];
};

const makeTopics = () => {
  const topics = new Map<string, Set<Queue.Queue<unknown, Cause.Done>>>();
  return {
    heard: (topic: string, message: unknown) => {
      for (const queue of topics.get(topic) ?? [])
        Queue.offerUnsafe(queue, message);
    },
    listen: (topic: string) =>
      Stream.callback<unknown>((queue) =>
        Effect.acquireRelease(
          Effect.sync(() => {
            topics.set(topic, (topics.get(topic) ?? new Set()).add(queue));
          }),
          () =>
            Effect.sync(() => {
              const here = topics.get(topic);
              here?.delete(queue);
              if (here?.size === 0) topics.delete(topic);
            }),
        ),
      ),
  };
};

export const makeStorage = (
  driver: StorageDriver,
  tabs: Tabs,
): Effect.Effect<ReplicaStorageShape, never, Scope.Scope> =>
  Effect.gen(function* () {
    const scope = scopeOf(driver.prefix);
    const handles = makeHandles();
    const topics = makeTopics();
    const memo = new Map<string, unknown>();
    const tableLock = (path: string) => `${scope}/table/${path}`;
    const treeLock = (path: string) => `${scope}/tree/${path}`;
    const entering = (path: string) =>
      Effect.forEach(
        ancestorsOf(path),
        (above) => held(tabs.locks, treeLock(above), 'shared'),
        { discard: true },
      );

    const heard = (message: Message) => {
      switch (message._tag) {
        case 'Change':
          return handles.heard(message.path, message.change);
        case 'Removed':
          return handles.removed(message.under);
        case 'Topic':
          return topics.heard(message.topic, message.message);
      }
    };

    const bus = yield* Effect.acquireRelease(
      Effect.sync(() =>
        tabs.transport(scope, (message) => heard(message as Message)),
      ),
      (bus) => Effect.sync(() => bus.close()),
    );
    const send = (message: Message) => bus.send(message);

    const sweep = (spec: TableSpec, own: string) =>
      Effect.gen(function* () {
        for (const path of yield* driver.list)
          if (path !== own && unshaped(path) === spec.path)
            yield* Effect.uninterruptible(
              holding(tabs.locks, tableLock(path), 'exclusive', false, (free) =>
                free ? driver.drop(path) : Effect.void,
              ),
            );
      }).pipe(Effect.ignore);

    const open = (spec: TableSpec) =>
      Effect.gen(function* () {
        const path = shaped(spec.path, spec.shape);
        const tableOf = yield* handles.register(path);
        const kept = yield* Effect.scope;
        const stored = yield* Effect.scoped(
          Effect.andThen(
            entering(spec.path),
            Scope.provide(
              Effect.andThen(
                held(tabs.locks, tableLock(path), 'shared'),
                driver.open({ path, indexes: spec.indexes }),
              ),
              kept,
            ),
          ),
        );
        yield* Effect.forkIn(sweep(spec, path), kept);
        return tableOf(stored, (change) =>
          send({ _tag: 'Change', path, change }),
        );
      });

    const tablesUnder = (under: string) =>
      Effect.map(driver.list, (paths) =>
        paths.filter((path) => isUnder(path, under)).sort(),
      );

    const list = (under: string) =>
      Effect.map(tablesUnder(under), (paths) => [
        ...new Set(paths.map(unshaped)),
      ]);

    const remove = (under: string) =>
      Effect.scoped(
        Effect.gen(function* () {
          yield* held(tabs.locks, treeLock(under), 'exclusive');
          send({ _tag: 'Removed', under });
          handles.removed(under);
          const paths = yield* tablesUnder(under);
          for (const path of paths)
            yield* held(tabs.locks, tableLock(path), 'exclusive');
          for (const path of paths) yield* driver.drop(path);
        }),
      );

    const shape: ReplicaStorageShape = {
      engine: driver.engine,
      prefix: driver.prefix,
      open,
      list,
      remove,
      lock: exclusive(tabs.locks, scope),
      broadcast: {
        send: (topic, message) =>
          Effect.sync(() => send({ _tag: 'Topic', topic, message })),
        listen: topics.listen,
      },
      local: <A>(key: string, make: () => A): A => {
        if (!memo.has(key)) memo.set(key, make());
        return memo.get(key) as A;
      },
    };
    return shape;
  });

export interface Tabs {
  readonly locks: Locks;
  readonly transport: (
    scope: string,
    heard: (message: unknown) => void,
  ) => {
    readonly send: (message: unknown) => void;
    readonly close: () => void;
  };
}
