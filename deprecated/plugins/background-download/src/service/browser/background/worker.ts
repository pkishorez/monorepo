import { openStore, PING } from '../store/index.ts';
import { abort, type BackgroundFetchEvent, fail, succeed } from './events.ts';

export interface WorkerScope {
  addEventListener(type: string, listener: (event: Event) => void): void;
  readonly clients: {
    matchAll(options: {
      type: 'window';
    }): Promise<ReadonlyArray<{ focus(): Promise<unknown> }>>;
    openWindow(url: string): Promise<unknown>;
  };
  readonly registration: { readonly scope: string };
}

export interface WorkerPlugin {
  readonly name: string;
  readonly start: (global: WorkerScope) => void;
}

interface PingEvent extends Event {
  readonly data: unknown;
  readonly ports: ReadonlyArray<MessagePort>;
}

const isPing = (data: unknown): boolean =>
  typeof data === 'object' &&
  data !== null &&
  (data as { type?: unknown }).type === PING;

const NAME = '@kestack/plugin-background-download';

const settle = (promise: Promise<void>): Promise<void> =>
  promise.catch((cause: unknown) => console.error(`[${NAME}]`, cause));

export const worker: WorkerPlugin = {
  name: NAME,
  start: (global) => {
    const store = openStore();
    const on = (
      type: string,
      handle: (event: BackgroundFetchEvent) => Promise<void>,
    ) =>
      global.addEventListener(type, (event) => {
        const fetchEvent = event as BackgroundFetchEvent;
        fetchEvent.waitUntil(settle(handle(fetchEvent)));
      });

    on('backgroundfetchsuccess', (event) => succeed(store, event));
    on('backgroundfetchfail', (event) => fail(store, event));
    on('backgroundfetchabort', (event) => abort(store, event));
    on('backgroundfetchclick', async () => {
      const [open] = await global.clients.matchAll({ type: 'window' });
      if (open !== undefined) await open.focus();
      else await global.clients.openWindow(global.registration.scope);
    });

    global.addEventListener('message', (event) => {
      const message = event as PingEvent;
      if (isPing(message.data)) message.ports[0]?.postMessage({ type: PING });
    });
  },
};
