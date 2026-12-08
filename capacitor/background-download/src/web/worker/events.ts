import type {
  BackgroundFetchRegistration,
  Entry,
  Store,
} from '../store/index.ts';
import { finishedEntry } from '../store/index.ts';

/** The parts of a Background Fetch event the handlers read. */
export interface BackgroundFetchEvent extends Event {
  readonly registration: BackgroundFetchRegistration;
  waitUntil(promise: Promise<unknown>): void;
  /** Only on success and fail events. */
  updateUI?(options: { title?: string }): Promise<void>;
}

const FAILURES: Record<string, string> = {
  aborted: 'The download was stopped.',
  'fetch-error': 'The network failed during the download.',
  'quota-exceeded': 'The browser ran out of storage for the download.',
  'download-total-exceeded': 'The server sent more than it said it would.',
};

const firstResponse = async (
  registration: BackgroundFetchRegistration,
): Promise<Response | undefined> => {
  const [record] = await registration.matchAll();
  return record === undefined
    ? undefined
    : record.responseReady.catch(() => undefined);
};

const httpError = (response: Response): string =>
  `HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}`;

const running = (entry: Entry, next: Partial<Entry>): Entry | undefined =>
  finishedEntry(entry) ? undefined : { ...entry, ...next };

const tellUser = (event: BackgroundFetchEvent, title: string) =>
  event.updateUI?.({ title }).catch(() => {});

/** The body arrived: store it, then mark the download `done` (or `failed` on an HTTP error). */
export const succeed = async (
  store: Store,
  event: BackgroundFetchEvent,
): Promise<void> => {
  const registration = event.registration;
  const id = registration.id;
  const entry = await store.get(id);
  if (entry === undefined || finishedEntry(entry)) return;
  const response = await firstResponse(registration);
  if (response === undefined || !response.ok) {
    const error =
      response === undefined
        ? 'The download had no response.'
        : httpError(response);
    await store.change(id, (current) =>
      running(current, { state: 'failed', error }),
    );
    await tellUser(event, `${entry.title} failed`);
    return;
  }
  try {
    await store.saveFile(id, response);
  } catch (cause) {
    await store.change(id, (current) =>
      running(current, {
        state: 'failed',
        error: `The file could not be stored: ${String(cause)}`,
      }),
    );
    await tellUser(event, `${entry.title} failed`);
    return;
  }
  const received = registration.downloaded;
  const done = await store.change(id, (current) =>
    running(current, {
      state: 'done',
      received,
      total: registration.downloadTotal || received,
      error: null,
    }),
  );
  // Removed or cancelled while the body was stored: keep no orphan file.
  if (done === undefined) await store.dropFile(id).catch(() => {});
  else await tellUser(event, `${entry.title} is ready`);
};

/** The browser gave up: mark the download `failed` with the clearest reason it has. */
export const fail = async (
  store: Store,
  event: BackgroundFetchEvent,
): Promise<void> => {
  const registration = event.registration;
  const reason = registration.failureReason;
  let error = FAILURES[reason] ?? 'The download failed.';
  if (reason === 'bad-status') {
    const response = await firstResponse(registration);
    error =
      response === undefined
        ? 'The server answered with an error.'
        : httpError(response);
  }
  const next = await store.change(registration.id, (current) =>
    running(current, {
      state: 'failed',
      received: registration.downloaded,
      error,
    }),
  );
  if (next !== undefined) await tellUser(event, `${next.title} failed`);
};

/** Stopped from the browser's download UI, or by `cancel`. */
export const abort = async (
  store: Store,
  event: BackgroundFetchEvent,
): Promise<void> => {
  await store.change(event.registration.id, (current) =>
    running(current, { state: 'cancelled', error: null }),
  );
};
