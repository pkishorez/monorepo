import { WEB_NAME } from '../../plugin/index.ts';
import { openOutbox, type Env, type Outbox } from '../outbox/index.ts';

/** A service-worker plugin, as `@kestack/web-platform/pwa/worker` runs it. */
export interface WorkerPlugin {
  readonly name: string;
  readonly start: (global: ServiceWorkerGlobalScope) => void;
}

/** The Background Sync event; not in TypeScript's DOM types. */
interface SyncEvent extends ExtendableEvent {
  readonly tag: string;
  readonly lastChance?: boolean;
}

/** How long one sync event keeps waiting out short backoffs before handing back to the browser. */
const BUDGET = 60_000;

/**
 * Drains the outbox on the `kestack-background-sync` sync event. When jobs are
 * still pending at the end, the event fails, so the browser fires it again later.
 */
export const backgroundSync: WorkerPlugin = {
  name: '@kestack/capability-background-sync',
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

/** Rejects while jobs are left, which tells the browser to retry the sync later. */
export const drainForSync = async (
  outbox: Outbox,
  budget: number = BUDGET,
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
