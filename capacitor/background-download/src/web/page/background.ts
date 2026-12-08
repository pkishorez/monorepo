/**
 * Background Fetch: the browser downloads, even after every tab closes, and
 * the worker plugin stores the result.
 */
import {
  type BackgroundFetchManager,
  type BackgroundFetchRegistration,
  type Entry,
  finishedEntry,
  PING,
  type Store,
} from '../store/index.ts';

const PING_TIMEOUT = 3000;
const READY_TIMEOUT = 5000;

const within = <A>(promise: Promise<A>, ms: number, fallback: A): Promise<A> =>
  new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(fallback);
      },
    );
  });

/** Whether the active worker runs this package's worker plugin. */
const pluginRuns = (worker: ServiceWorker): Promise<boolean> =>
  new Promise((resolve) => {
    const channel = new MessageChannel();
    const end = (runs: boolean) => {
      clearTimeout(timer);
      channel.port1.close();
      resolve(runs);
    };
    const timer = setTimeout(() => end(false), PING_TIMEOUT);
    channel.port1.onmessage = () => end(true);
    worker.postMessage({ type: PING }, [channel.port2]);
  });

/** The browser's Background Fetch manager, when it has one and a service worker is registered. */
export const browserManager = async (): Promise<
  { manager: BackgroundFetchManager; worker: ServiceWorker } | undefined
> => {
  const container = globalThis.navigator?.serviceWorker as
    | ServiceWorkerContainer
    | undefined;
  if (container === undefined) return undefined;
  let registration = await container.getRegistration().catch(() => undefined);
  if (registration === undefined) return undefined;
  if (registration.active === null) {
    registration = await within(container.ready, READY_TIMEOUT, registration);
  }
  const manager = (
    registration as ServiceWorkerRegistration & {
      backgroundFetch?: BackgroundFetchManager;
    }
  ).backgroundFetch;
  const worker = registration.active;
  return manager === undefined || worker === null
    ? undefined
    : { manager, worker };
};

/**
 * The manager to start new downloads with: only when the active service
 * worker runs the plugin that finishes them. `null`: settled, there is none.
 * `undefined`: no active service worker yet, so ask again later.
 */
export const findManager = async (): Promise<
  BackgroundFetchManager | null | undefined
> => {
  const found = await browserManager();
  if (found === undefined) {
    const hasApi = 'BackgroundFetchManager' in globalThis;
    return hasApi ? undefined : null;
  }
  return (await pluginRuns(found.worker)) ? found.manager : null;
};

/** How long the browser gets to accept a Background Fetch before the page downloads it itself. */
const START_TIMEOUT = 10_000;

/**
 * `fetch()` can stay pending: Chrome on Android hands it to its download
 * service and may never answer. Past `ms` it counts as refused, and a
 * registration that turns up later is aborted, so the file is not fetched twice.
 */
const startedWithin = (
  started: Promise<BackgroundFetchRegistration>,
  ms: number,
): Promise<BackgroundFetchRegistration> =>
  new Promise((resolve, reject) => {
    let late = false;
    const timer = setTimeout(() => {
      late = true;
      reject(new Error('The browser did not start the Background Fetch.'));
    }, ms);
    started.then(
      (registration) => {
        clearTimeout(timer);
        if (late) void registration.abort().catch(() => false);
        else resolve(registration);
      },
      (cause: unknown) => {
        clearTimeout(timer);
        reject(cause);
      },
    );
  });

/** Hands the download to the browser. Rejects when the browser refuses it, or does not answer. */
export const startBackground = async (
  store: Store,
  manager: BackgroundFetchManager,
  entry: Entry,
): Promise<BackgroundFetchRegistration> => {
  const registration = await startedWithin(
    manager.fetch(
      entry.id,
      [new Request(entry.url, { headers: entry.headers })],
      { title: entry.title },
    ),
    START_TIMEOUT,
  );
  await store.change(entry.id, (current) =>
    finishedEntry(current)
      ? undefined
      : {
          ...current,
          state: 'running',
          received: registration.downloaded,
          total: registration.downloadTotal || null,
        },
  );
  return registration;
};

const POLL = 1000;

/**
 * Records progress while this page is open; the worker records the end.
 * Chrome does not always fire `progress`, so the page also reads the
 * browser's own record every second until it has a result.
 */
export const watch = (
  store: Store,
  registration: BackgroundFetchRegistration,
  manager?: BackgroundFetchManager,
): void => {
  let last = -1;
  const record = (current: BackgroundFetchRegistration) => {
    if (current.result !== '' || current.downloaded === last) return;
    last = current.downloaded;
    void store
      .change(current.id, (entry) =>
        finishedEntry(entry)
          ? undefined
          : {
              ...entry,
              state: 'running',
              received: current.downloaded,
              total: current.downloadTotal || entry.total,
            },
      )
      .catch(() => {});
  };
  registration.addEventListener('progress', () => record(registration));
  if (manager === undefined || typeof setInterval !== 'function') return;
  const timer = setInterval(() => {
    void manager
      .get(registration.id)
      .then((current) => {
        if (current === undefined || current.result !== '') {
          clearInterval(timer);
          return;
        }
        record(current);
      })
      .catch(() => clearInterval(timer));
  }, POLL);
};

const LOST =
  'The browser ended this download without reporting how. Start it again.';

/**
 * After a reload: picks up the downloads the browser still runs, and fails
 * the ones it no longer knows (the worker records every one it finishes).
 */
export const reconcileBackground = async (
  store: Store,
  manager: BackgroundFetchManager | undefined,
  entries: ReadonlyArray<Entry>,
): Promise<void> => {
  for (const entry of entries) {
    const registration = await manager?.get(entry.id).catch(() => undefined);
    if (registration !== undefined) {
      if (registration.result === '') {
        watch(store, registration, manager);
        await store.change(entry.id, (current) =>
          finishedEntry(current)
            ? undefined
            : {
                ...current,
                state: 'running',
                received: registration.downloaded,
                total: registration.downloadTotal || current.total,
              },
        );
      }
      // A result means the worker is handling it right now.
      continue;
    }
    await store.change(entry.id, (current) =>
      finishedEntry(current)
        ? undefined
        : {
            ...current,
            state: 'failed',
            error:
              manager === undefined
                ? 'Background downloads are no longer available in this browser. Start it again.'
                : LOST,
          },
    );
  }
};

/** Stops the browser's download, when it still runs one under this id. */
export const abortBackground = async (
  manager: BackgroundFetchManager | undefined,
  id: string,
): Promise<void> => {
  const registration = await manager?.get(id).catch(() => undefined);
  await registration?.abort().catch(() => false);
};
