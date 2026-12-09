/**
 * The fallback without Background Fetch: this page fetches the file itself,
 * streams it into the cache, and records progress. It runs only while the
 * page is open; a Web Lock tells other tabs and the next load whether it
 * still runs.
 */
import { type Entry, finishedEntry, type Store } from '../store/index.ts';

const PROGRESS_EVERY = 250;

const lockName = (id: string) => `kestack-background-download/${id}`;

const locks = (): LockManager | undefined =>
  (globalThis.navigator as Navigator | undefined)?.locks;

/** Holds this download's lock while `run` runs, where the browser has Web Locks. */
const holding = (id: string, run: () => Promise<void>): Promise<void> => {
  const manager = locks();
  return manager === undefined
    ? run()
    : manager.request(lockName(id), run).then(() => {});
};

/** `null` when the server did not say, or said it for a compressed body. */
const totalOf = (response: Response): number | null => {
  const encoding = response.headers.get('content-encoding');
  if (encoding !== null && encoding !== 'identity') return null;
  const length = Number(response.headers.get('content-length') ?? NaN);
  return Number.isFinite(length) && length >= 0 ? length : null;
};

const counting = (count: (bytes: number) => void) =>
  new TransformStream<Uint8Array, Uint8Array>({
    transform: (chunk, controller) => {
      count(chunk.byteLength);
      controller.enqueue(chunk);
    },
  });

const active = (entry: Entry, next: Partial<Entry>): Entry | undefined =>
  finishedEntry(entry) ? undefined : { ...entry, ...next };

/**
 * Downloads `entry` into the store. Never rejects: every outcome ends in the
 * entry's state. An aborted `signal` means it was cancelled or removed.
 */
const ATTEMPTS = 3;

/** A dropped connection, which is worth trying again; not an HTTP answer. */
const isNetwork = (cause: unknown) =>
  cause instanceof TypeError ||
  (cause instanceof Error && /network/i.test(cause.message));

export const runForeground = (
  store: Store,
  entry: Entry,
  signal: AbortSignal,
  attempt = 1,
): Promise<void> => {
  let retry = false;
  return holding(entry.id, async () => {
    const { id } = entry;
    const failWith = (error: string) =>
      store.change(id, (current) =>
        active(current, { state: 'failed', error }),
      );
    try {
      const response = await fetch(entry.url, {
        headers: entry.headers,
        signal,
      });
      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        await failWith(
          `HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}`,
        );
        return;
      }
      const total = totalOf(response);
      await store.change(id, (current) =>
        active(current, { state: 'running', received: 0, total }),
      );
      let received = 0;
      let written = Date.now();
      const body =
        response.body?.pipeThrough(
          counting((bytes) => {
            received += bytes;
            if (Date.now() - written < PROGRESS_EVERY) return;
            written = Date.now();
            const now = received;
            void store
              .change(id, (current) => active(current, { received: now }))
              .catch(() => {});
          }),
        ) ?? null;
      await store.saveFile(
        id,
        new Response(body, { headers: response.headers }),
      );
      if (signal.aborted) throw signal.reason;
      const done = await store.change(id, (current) =>
        active(current, {
          state: 'done',
          received,
          total: total ?? received,
          error: null,
        }),
      );
      // Cancelled or removed while the body was stored: keep no orphan file.
      if (done === undefined) await store.dropFile(id).catch(() => {});
    } catch (cause) {
      await store.dropFile(id).catch(() => {});
      if (signal.aborted) return;
      if (attempt < ATTEMPTS && isNetwork(cause)) {
        retry = true;
        return;
      }
      await failWith(
        cause instanceof Error ? cause.message : 'The download failed.',
      ).catch(() => {});
    }
  })
    .catch(() => {})
    .then(() =>
      retry ? runForeground(store, entry, signal, attempt + 1) : undefined,
    );
};

const CLOSED =
  'The page closed before the download finished. Without Background Fetch, a download runs only while the app is open. Start it again.';

/**
 * After a reload: a foreground download whose lock nobody holds lost its page,
 * so it is marked `failed` instead of staying `running` forever.
 */
export const reconcileForeground = async (
  store: Store,
  entries: ReadonlyArray<Entry>,
): Promise<void> => {
  const manager = locks();
  const held = new Set(
    manager === undefined
      ? []
      : ((await manager.query().catch(() => undefined))?.held ?? []).map(
          (lock) => lock.name,
        ),
  );
  for (const entry of entries) {
    if (held.has(lockName(entry.id))) continue;
    await store.change(entry.id, (current) =>
      active(current, { state: 'failed', error: CLOSED }),
    );
  }
};
