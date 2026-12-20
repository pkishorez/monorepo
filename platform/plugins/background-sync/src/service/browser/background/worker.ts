import {
  openOutbox,
  WEB_NAME,
  type Env,
  type Outbox,
} from '../outbox/index.ts';

export interface WorkerPlugin {
  readonly name: string;
  readonly start: (global: ServiceWorkerGlobalScope) => void;
}

interface SyncEvent extends ExtendableEvent {
  readonly tag: string;
  readonly lastChance?: boolean;
}

const BUDGET_MS = 60_000;

export const backgroundSync: WorkerPlugin = {
  name: '@kestack/plugin-background-sync',
  start: (global) => {
    let outbox: Outbox | undefined;
    global.addEventListener('sync', (event) => {
      const sync = event as SyncEvent;
      if (sync.tag !== WEB_NAME) return;
      outbox ??= openOutbox(workerEnv(global));
      sync.waitUntil(drainForSync(outbox));
    });
  },
};

export const drainForSync = async (
  outbox: Outbox,
  budget: number = BUDGET_MS,
): Promise<void> => {
  const left = await outbox.drainUntilIdle(budget);
  if (left.count > 0) {
    throw new Error(`${left.count} background sync job(s) still pending`);
  }
};

const workerEnv = (global: ServiceWorkerGlobalScope): Env => {
  const Channel = (global as { BroadcastChannel?: typeof BroadcastChannel })
    .BroadcastChannel;
  return {
    indexedDB: global.indexedDB,
    fetch: (input, init) => global.fetch(input, init),
    locks: global.navigator.locks,
    channel: Channel === undefined ? undefined : (name) => new Channel(name),
    online: () => global.navigator.onLine !== false,
  };
};
