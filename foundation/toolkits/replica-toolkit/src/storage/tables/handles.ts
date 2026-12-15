import { Deferred, Effect, Queue, Stream } from 'effect';
import type { Cause, Scope } from 'effect';
import type { StoredTable, Table, TableChange } from '../../contract/index.js';

interface Handle {
  readonly queues: Set<Queue.Queue<TableChange, Cause.Done>>;
  readonly removed: Deferred.Deferred<void>;
}

export interface Handles {
  readonly register: (
    path: string,
  ) => Effect.Effect<
    (stored: StoredTable, wrote: (change: TableChange) => void) => Table,
    never,
    Scope.Scope
  >;
  readonly heard: (path: string, change: TableChange) => void;
  readonly removed: (under: string) => void;
}

export const isUnder = (path: string, under: string): boolean =>
  under === '' || path === under || path.startsWith(`${under}/`);

const isEmpty = (change: TableChange): boolean =>
  change.put.length === 0 &&
  change.remove.length === 0 &&
  Object.keys(change.meta).length === 0;

const tableOf = (
  path: string,
  handle: Handle,
  stored: StoredTable,
  wrote: (change: TableChange) => void,
): Table => ({
  path,
  read: stored.read,
  get: stored.get,
  meta: stored.meta,
  write: (change) =>
    isEmpty(change)
      ? Effect.void
      : Effect.uninterruptible(
          Effect.tap(stored.write(change), () =>
            Effect.sync(() => wrote(change)),
          ),
        ),
  changes: Stream.callback<TableChange>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => handle.queues.add(queue)),
      () => Effect.sync(() => handle.queues.delete(queue)),
    ),
  ),
  removed: Deferred.await(handle.removed),
});

export const makeHandles = (): Handles => {
  const open = new Map<string, Set<Handle>>();

  const add = (path: string, handle: Handle) => {
    open.set(path, (open.get(path) ?? new Set()).add(handle));
  };

  const drop = (path: string, handle: Handle) => {
    const here = open.get(path);
    here?.delete(handle);
    if (here?.size === 0) open.delete(path);
    for (const queue of handle.queues) Queue.endUnsafe(queue);
    handle.queues.clear();
  };

  const register = (path: string) =>
    Effect.map(
      Effect.acquireRelease(
        Effect.sync(() => {
          const handle: Handle = {
            queues: new Set(),
            removed: Deferred.makeUnsafe<void>(),
          };
          add(path, handle);
          return handle;
        }),
        (handle) => Effect.sync(() => drop(path, handle)),
      ),
      (handle) => (stored: StoredTable, wrote: (change: TableChange) => void) =>
        tableOf(path, handle, stored, wrote),
    );

  return {
    register,
    heard: (path, change) => {
      for (const handle of open.get(path) ?? [])
        for (const queue of handle.queues) Queue.offerUnsafe(queue, change);
    },
    removed: (under) => {
      for (const [path, here] of open)
        if (isUnder(path, under))
          for (const handle of here)
            Deferred.doneUnsafe(handle.removed, Effect.void);
    },
  };
};
