import { CHUNK_SIZE } from '@kestack/opfs-files';
import { type Entry, finishedEntry, type Store } from './store/index.ts';

const PROGRESS_SAVED_EVERY_MS = 250;

const lockName = (id: string) => `kestack-background-download/${id}`;

const locks = (): LockManager | undefined =>
  (globalThis.navigator as Navigator | undefined)?.locks;

const holdingLock = (id: string, run: () => Promise<void>): Promise<void> => {
  const manager = locks();
  return manager === undefined
    ? run()
    : manager.request(lockName(id), run).then(() => {});
};

const totalOf = (response: Response): number | null => {
  if (response.status === 206 || response.status === 416) {
    const whole = /\/(\d+)$/.exec(
      response.headers.get('content-range') ?? '',
    )?.[1];
    return whole === undefined ? null : Number(whole);
  }
  const encoding = response.headers.get('content-encoding');
  if (encoding !== null && encoding !== 'identity') return null;
  const length = Number(response.headers.get('content-length') ?? NaN);
  return Number.isFinite(length) && length >= 0 ? length : null;
};

const etagOf = (headers: Headers): string | null => {
  const etag = headers.get('etag');
  return etag !== null && etag.startsWith('"') ? etag : null;
};

const counting = (count: (bytes: number) => void) =>
  new TransformStream<Uint8Array, Uint8Array>({
    transform: (chunk, controller) => {
      count(chunk.byteLength);
      controller.enqueue(chunk);
    },
  });

const active = (entry: Entry, next: Partial<Entry>): Entry | undefined =>
  finishedEntry(entry) || entry.state === 'paused'
    ? undefined
    : { ...entry, ...next };

const ATTEMPTS = 3;

const isDroppedConnection = (cause: unknown) =>
  cause instanceof TypeError ||
  (cause instanceof Error && /network/i.test(cause.message));

const runToOpfs = async (
  store: Store,
  entry: Entry,
  signal: AbortSignal,
): Promise<void> => {
  const { id } = entry;
  const latest = (await store.get(id)) ?? entry;
  const written =
    latest.etag !== undefined && latest.etag !== null
      ? await store.opfsSize(id)
      : 0;
  const rangeHeaders: Record<string, string> =
    written > 0 && latest.etag !== undefined && latest.etag !== null
      ? { range: `bytes=${written}-`, 'if-range': latest.etag }
      : {};
  const headers = { ...latest.headers, ...rangeHeaders };

  const response = await fetch(latest.url, { headers, signal });
  if (response.status === 416 && totalOf(response) === written) {
    await store.change(id, (current) =>
      active(current, {
        state: 'done',
        received: written,
        total: written,
        error: null,
        storage: 'opfs',
      }),
    );
    return;
  }
  if (!response.ok || response.body === null) {
    await response.body?.cancel().catch(() => {});
    await store.change(id, (current) =>
      active(current, {
        state: 'failed',
        error: `HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}`,
      }),
    );
    return;
  }

  const resumed = response.status === 206 && written > 0;
  let at = resumed ? written : 0;
  const total = totalOf(response);
  const etag = resumed
    ? (latest.etag ?? etagOf(response.headers))
    : etagOf(response.headers);
  const contentType =
    response.headers.get('content-type') ?? latest.contentType ?? null;

  if (!resumed) {
    await store.resetOpfs(id);
  }

  await store.change(id, (current) =>
    active(current, {
      state: 'running',
      received: at,
      total,
      etag,
      contentType,
      storage: 'opfs',
    }),
  );

  const reader = response.body.getReader();
  let piece = new Uint8Array(CHUNK_SIZE);
  let filled = 0;
  let lastSaved = Date.now();

  const flush = async (forceReport = false) => {
    if (filled === 0) return;
    if (signal.aborted) throw signal.reason;
    const bytes = piece.subarray(0, filled).slice();
    await store.writeChunk(id, at, bytes);
    at += filled;
    filled = 0;
    piece = new Uint8Array(CHUNK_SIZE);
    if (forceReport || Date.now() - lastSaved >= PROGRESS_SAVED_EVERY_MS) {
      lastSaved = Date.now();
      const now = at;
      await store
        .change(id, (current) => active(current, { received: now }))
        .catch(() => {});
    }
  };

  const onAbort = () => {
    void reader.cancel().catch(() => {});
  };
  if (signal.aborted) onAbort();
  else signal.addEventListener('abort', onAbort, { once: true });

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      let from = 0;
      while (from < value.byteLength) {
        const take = Math.min(CHUNK_SIZE - filled, value.byteLength - from);
        piece.set(value.subarray(from, from + take), filled);
        filled += take;
        from += take;
        if (filled === CHUNK_SIZE) await flush();
      }
      if (signal.aborted) throw signal.reason;
    }
    if (signal.aborted) throw signal.reason;
    await flush(true);
  } catch (cause) {
    if (filled > 0) {
      const partial = piece.subarray(0, filled).slice();
      await store
        .writeChunk(id, at, partial)
        .then(() => {
          at += filled;
          filled = 0;
        })
        .catch(() => {});
    }
    void reader.cancel().catch(() => {});
    throw cause;
  } finally {
    signal.removeEventListener('abort', onAbort);
  }

  if (signal.aborted) throw signal.reason;
  const done = await store.change(id, (current) =>
    active(current, {
      state: 'done',
      received: at,
      total: total ?? at,
      error: null,
      storage: 'opfs',
    }),
  );
  if (done === undefined) await store.dropFile(id).catch(() => {});
};

const runToCache = async (
  store: Store,
  entry: Entry,
  signal: AbortSignal,
): Promise<void> => {
  const { id } = entry;
  const response = await fetch(entry.url, {
    headers: entry.headers,
    signal,
  });
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    await store.change(id, (current) =>
      active(current, {
        state: 'failed',
        error: `HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}`,
      }),
    );
    return;
  }
  const total = totalOf(response);
  await store.change(id, (current) =>
    active(current, { state: 'running', received: 0, total, storage: 'cache' }),
  );
  let received = 0;
  let written = Date.now();
  const body =
    response.body?.pipeThrough(
      counting((bytes) => {
        received += bytes;
        if (Date.now() - written < PROGRESS_SAVED_EVERY_MS) return;
        written = Date.now();
        const now = received;
        void store
          .change(id, (current) => active(current, { received: now }))
          .catch(() => {});
      }),
    ) ?? null;
  await store.saveFile(id, new Response(body, { headers: response.headers }));
  if (signal.aborted) throw signal.reason;
  const done = await store.change(id, (current) =>
    active(current, {
      state: 'done',
      received,
      total: total ?? received,
      error: null,
      storage: 'cache',
    }),
  );
  if (done === undefined) await store.dropFile(id).catch(() => {});
};

export const runForeground = (
  store: Store,
  entry: Entry,
  signal: AbortSignal,
  attempt = 1,
): Promise<void> => {
  let retry = false;
  return holdingLock(entry.id, async () => {
    const { id } = entry;
    const useOpfs = store.hasOpfs();
    try {
      if (useOpfs) await runToOpfs(store, entry, signal);
      else await runToCache(store, entry, signal);
    } catch (cause) {
      if (!useOpfs) await store.dropFile(id).catch(() => {});
      if (signal.aborted) return;
      if (attempt < ATTEMPTS && isDroppedConnection(cause)) {
        retry = true;
        return;
      }
      await store
        .change(id, (current) =>
          active(current, {
            state: 'failed',
            error:
              cause instanceof Error ? cause.message : 'The download failed.',
          }),
        )
        .catch(() => {});
    }
  })
    .catch(() => {})
    .then(() =>
      retry ? runForeground(store, entry, signal, attempt + 1) : undefined,
    );
};

const CLOSED =
  'The page closed before the download finished. Without Background Fetch, a download runs only while the app is open. Resume or start it again.';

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
    if (entry.state === 'paused') continue;
    if (held.has(lockName(entry.id))) continue;
    await store.change(entry.id, (current) =>
      active(current, { state: 'failed', error: CLOSED }),
    );
  }
};
