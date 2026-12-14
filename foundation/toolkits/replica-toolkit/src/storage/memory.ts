import { Effect, Layer } from 'effect';
import { ReplicaStorage } from '../contract/index.js';
import { memoryDriver, memoryStore } from './drivers/memory/index.js';
import type { MemoryStore } from './drivers/memory/index.js';
import { makeStorage } from './tables/index.js';
import type { Tabs } from './tables/index.js';
import { inProcessLocks, memoryTransport } from './tabs/index.js';

interface World extends Tabs {
  readonly store: MemoryStore;
}

const makeWorld = (): World => ({
  store: memoryStore(),
  locks: inProcessLocks(),
  transport: memoryTransport(),
});

const layerIn = (
  world: () => World,
  options: MemoryOptions = {},
): Layer.Layer<ReplicaStorage> =>
  Layer.effect(
    ReplicaStorage,
    Effect.suspend(() => {
      const here = world();
      return makeStorage(
        memoryDriver(here.store, options.prefix ?? 'memory'),
        here,
      );
    }),
  );

const shared = (): SharedMemory => {
  const world = makeWorld();
  return { layer: (options) => layerIn(() => world, options) };
};

/**
 * Storage in memory, for tests and stories.
 *
 * `ReplicaMemory.layer()` keeps a new, empty store each time the Layer is built.
 * `ReplicaMemory.shared()` gives one store, one lock manager and one channel that
 * every Layer it makes shares, so several runtimes in one process act as tabs.
 */
export const ReplicaMemory = {
  layer: (options?: MemoryOptions): Layer.Layer<ReplicaStorage> =>
    layerIn(makeWorld, options),
  shared,
} as const;

/** Options of a memory Layer: its `prefix`, `memory` unless given. */
export interface MemoryOptions {
  readonly prefix?: string;
}

/** Several tabs in one process: each `layer()` is one tab over the same store. */
export interface SharedMemory {
  readonly layer: (options?: MemoryOptions) => Layer.Layer<ReplicaStorage>;
}
