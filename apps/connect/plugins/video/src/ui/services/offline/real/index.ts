import { Effect, Layer, SubscriptionRef } from 'effect';
import { type Copy, Offline, OfflineFailed } from '../contract/index.ts';

const DATABASE = 'video-offline';

const COPIES = 'copies';

const CHUNKS = 'chunks';

const CHUNK_BYTES = 8 * 1024 * 1024;

const FOLDER = 'videos';

const TYPE = 'video/mp4';

interface Sink {
  readonly write: (chunk: Uint8Array) => Promise<void>;
  readonly close: () => Promise<void>;
  readonly abort: () => Promise<void>;
}

const opened = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const opening = indexedDB.open(DATABASE, 1);
    opening.onupgradeneeded = () => {
      opening.result.createObjectStore(COPIES, { keyPath: 'key' });
      opening.result.createObjectStore(CHUNKS);
    };
    opening.onsuccess = () => resolve(opening.result);
    opening.onerror = () => reject(opening.error);
  });

const asked = <A>(
  store: string,
  mode: IDBTransactionMode,
  ask: (store: IDBObjectStore) => IDBRequest<A>,
) =>
  opened().then(
    (database) =>
      new Promise<A>((resolve, reject) => {
        const request = ask(
          database.transaction(store, mode).objectStore(store),
        );
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }),
  );

const chunksOf = (key: string) => IDBKeyRange.bound(`${key}#`, `${key}#￿`);

const chunkKey = (key: string, at: number) =>
  `${key}#${String(at).padStart(6, '0')}`;

const nameOf = (key: string) => `${key.replace(/[^\w-]/g, '_')}.mp4`;

const canWriteFiles = () =>
  typeof navigator !== 'undefined' &&
  typeof navigator.storage?.getDirectory === 'function' &&
  typeof FileSystemFileHandle !== 'undefined' &&
  'createWritable' in FileSystemFileHandle.prototype;

const folder = () =>
  navigator.storage
    .getDirectory()
    .then((root) => root.getDirectoryHandle(FOLDER, { create: true }));

const inFiles = async (key: string): Promise<Sink> => {
  const at = await folder();
  const handle = await at.getFileHandle(nameOf(key), { create: true });
  const writable = await handle.createWritable();
  return {
    write: (chunk) => writable.write(chunk as Uint8Array<ArrayBuffer>),
    close: () => writable.close(),
    abort: async () => {
      await writable.abort().catch(() => undefined);
      await at.removeEntry(nameOf(key)).catch(() => undefined);
    },
  };
};

const inDatabase = (key: string): Sink => {
  let waiting: Array<Uint8Array> = [];
  let size = 0;
  let at = 0;
  const flush = async () => {
    if (waiting.length === 0) return;
    const blob = new Blob(waiting as Array<Uint8Array<ArrayBuffer>>, {
      type: TYPE,
    });
    waiting = [];
    size = 0;
    await asked(CHUNKS, 'readwrite', (store) =>
      store.put(blob, chunkKey(key, at++)),
    );
  };
  return {
    write: async (chunk) => {
      waiting.push(chunk);
      size += chunk.byteLength;
      if (size >= CHUNK_BYTES) await flush();
    },
    close: flush,
    abort: async () => {
      await asked(CHUNKS, 'readwrite', (store) =>
        store.delete(chunksOf(key)),
      ).catch(() => undefined);
    },
  };
};

const dropped = async (key: string) => {
  if (canWriteFiles())
    await folder()
      .then((at) => at.removeEntry(nameOf(key)))
      .catch(() => undefined);
  await asked(CHUNKS, 'readwrite', (store) =>
    store.delete(chunksOf(key)),
  ).catch(() => undefined);
  await asked(COPIES, 'readwrite', (store) => store.delete(key)).catch(
    () => undefined,
  );
};

const fileFor = async (key: string): Promise<Blob> => {
  if (canWriteFiles()) {
    const file = await folder()
      .then((at) => at.getFileHandle(nameOf(key)))
      .then((handle) => handle.getFile())
      .catch(() => null);
    if (file !== null) return file;
  }
  const chunks = await asked<Array<Blob>>(CHUNKS, 'readonly', (store) =>
    store.getAll(chunksOf(key)),
  );
  if (chunks.length === 0) throw new Error('This video is not kept here');
  return new Blob(chunks, { type: TYPE });
};

const stored = () =>
  typeof indexedDB === 'undefined'
    ? Promise.resolve([] as Array<Copy>)
    : asked<Array<Copy>>(COPIES, 'readonly', (store) => store.getAll());

const whyOf = (cause: unknown) =>
  new OfflineFailed({
    why: cause instanceof Error ? cause.message : String(cause),
  });

export const layer = Layer.effect(
  Offline,
  Effect.gen(function* () {
    const found = yield* Effect.promise(() => stored().catch(() => []));
    const unfinished = found.filter(({ state }) => state !== 'kept');
    yield* Effect.promise(() =>
      Promise.all(unfinished.map(({ key }) => dropped(key))),
    );
    const copies = yield* SubscriptionRef.make<ReadonlyArray<Copy>>(
      found.filter(({ state }) => state === 'kept'),
    );
    const shown = (copy: Copy | null, key: string) =>
      Effect.runSync(
        SubscriptionRef.update(copies, (now) => [
          ...now.filter((each) => each.key !== key),
          ...(copy === null ? [] : [copy]),
        ]),
      );
    return {
      copies: SubscriptionRef.changes(copies),
      keep: ({ key, title, url }) =>
        Effect.tryPromise({
          try: async (signal) => {
            if (typeof indexedDB === 'undefined')
              throw new Error('This browser can’t keep videos');
            void navigator.storage?.persist?.().catch(() => false);
            const keeping: Copy = {
              key,
              title,
              state: 'keeping',
              progress: 0,
              size: null,
            };
            shown(keeping, key);
            await asked(COPIES, 'readwrite', (store) => store.put(keeping));
            const sink = canWriteFiles() ? await inFiles(key) : inDatabase(key);
            try {
              const response = await fetch(url, {
                credentials: 'include',
                signal,
              });
              if (!response.ok || response.body === null)
                throw new Error(
                  `The Computer answered ${response.status}, so nothing was kept`,
                );
              const total = Number(response.headers.get('content-length'));
              const reader = response.body.getReader();
              let size = 0;
              let percent = 0;
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                await sink.write(value);
                size += value.byteLength;
                const now = total > 0 ? Math.floor((size / total) * 100) : 0;
                if (now !== percent) {
                  percent = now;
                  shown({ ...keeping, progress: now / 100 }, key);
                }
              }
              await sink.close();
              const kept: Copy = {
                key,
                title,
                state: 'kept',
                progress: 1,
                size,
              };
              await asked(COPIES, 'readwrite', (store) => store.put(kept));
              shown(kept, key);
            } catch (cause) {
              await sink.abort();
              await dropped(key);
              shown(null, key);
              throw cause;
            }
          },
          catch: whyOf,
        }),
      remove: (key) =>
        Effect.promise(async () => {
          await dropped(key);
          shown(null, key);
        }),
      open: (key) =>
        Effect.tryPromise({
          try: async () => URL.createObjectURL(await fileFor(key)),
          catch: whyOf,
        }),
      close: (src) => Effect.sync(() => URL.revokeObjectURL(src)),
    };
  }),
);
