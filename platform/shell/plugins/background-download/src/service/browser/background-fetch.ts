import {
  type BackgroundFetchManager,
  type BackgroundFetchRegistration,
  type Entry,
  finishedEntry,
  PING,
  type Store,
} from './store/index.ts';

const PING_TIMEOUT_MS = 3000;
const READY_TIMEOUT_MS = 5000;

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

const pluginRuns = (worker: ServiceWorker): Promise<boolean> =>
  new Promise((resolve) => {
    const channel = new MessageChannel();
    const end = (runs: boolean) => {
      clearTimeout(timer);
      channel.port1.close();
      resolve(runs);
    };
    const timer = setTimeout(() => end(false), PING_TIMEOUT_MS);
    channel.port1.onmessage = () => end(true);
    worker.postMessage({ type: PING }, [channel.port2]);
  });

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
    registration = await within(
      container.ready,
      READY_TIMEOUT_MS,
      registration,
    );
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

const START_TIMEOUT_MS = 10_000;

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
    START_TIMEOUT_MS,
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

const POLL_EVERY_MS = 1000;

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
  }, POLL_EVERY_MS);
};

const LOST =
  'The browser ended this download without reporting how. Start it again.';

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

export const abortBackground = async (
  manager: BackgroundFetchManager | undefined,
  id: string,
): Promise<void> => {
  const registration = await manager?.get(id).catch(() => undefined);
  await registration?.abort().catch(() => false);
};
