import { Effect, Semaphore } from 'effect';
import type { Entity } from '../../../core/index.js';
import type { StdTableService } from '../../../db/index.js';
import { Memory } from '../../../db/memory/index.js';
import type { Layer } from 'effect';
import { channelOver, makeStore, type Lock } from '../../shared/store/index.js';

/*
 * The Store in this process's memory, gone when it ends. Every app given the
 * same `MemoryStore.make({ name? })` shares it as tabs share IndexedDB: the same tables,
 * every write heard by each, and one lock per scope a Strategy fetches. So
 * two tabs run side by side in one test.
 */

type Heard = (entities: ReadonlyArray<Entity<any>>) => void;

export interface MemoryOptions {
  /** What every database of this Store is named under: `memory` unless given. */
  readonly name?: string;
}

/** One lock per name, taken in turn; one held already runs `waiting` first. */
const inProcessLock = (): Lock => {
  const locks = new Map<string, Semaphore.Semaphore>();
  return (name, effect, waiting) =>
    Effect.suspend(() => {
      let lock = locks.get(name);
      if (lock === undefined) {
        lock = Semaphore.makeUnsafe(1);
        locks.set(name, lock);
      }
      const held = lock;
      return Effect.flatMap(held.withPermitsIfAvailable(1)(effect), (ran) =>
        ran._tag === 'Some'
          ? Effect.succeed(ran.value)
          : Effect.andThen(waiting, held.withPermit(effect)),
      );
    });
};

const memory = (options: MemoryOptions = {}) => {
  const tables = new Map<string, Layer.Layer<StdTableService<string>>>();
  const listeners = new Map<string, Set<Heard>>();
  return makeStore({
    name: options.name ?? 'memory',
    table: (database, table) => {
      let found = tables.get(database);
      if (found === undefined) {
        found = Memory.bind(table).layer as Layer.Layer<
          StdTableService<string>
        >;
        tables.set(database, found);
      }
      return found;
    },
    channel: (database) => {
      const here = listeners.get(database) ?? new Set<Heard>();
      listeners.set(database, here);
      let mine: Heard | null = null;
      return channelOver({
        // Everyone else in this process with the database open hears it.
        send: (entities) => {
          for (const heard of here) if (heard !== mine) heard(entities);
        },
        receive: (heard) => {
          mine = heard;
          here.add(heard);
        },
        close: () => {
          if (mine) here.delete(mine);
        },
      });
    },
    lock: inProcessLock(),
    databases: Effect.sync(() => [...tables.keys()]),
    destroy: (database) => Effect.sync(() => void tables.delete(database)),
    // Every opener is in this process, and the Store tells them itself.
    removals: { tell: () => {}, listen: () => {} },
  });
};

/** The Store in memory, shared by every app given this Layer: `MemoryStore.make({ name? })`. */
export const MemoryStore = { make: memory };
