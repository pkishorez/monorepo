import { Effect, Layer, Stream, SubscriptionRef } from 'effect';
import type { IDBConnection } from '@kestack/std-toolkit/db/idb';
import { Files, type FilesAt } from '@kestack/connect-plugin/ui';
import {
  type At,
  type Copy,
  Offline,
  OfflineFailed,
} from '../contract/index.ts';

const LEGACY_DATABASE = 'video-offline';

const LEGACY_FOLDER = 'videos';

const COPIES = 'copies';

const CHUNKS = 'chunks';

const CHUNK_BYTES = 8 * 1024 * 1024;

const TYPE = 'video/mp4';

interface Sink {
  readonly write: (chunk: Uint8Array) => Promise<void>;
  readonly close: () => Promise<void>;
  readonly abort: () => Promise<void>;
}

const missing = (database: IDBDatabase) =>
  [COPIES, CHUNKS].filter((name) => !database.objectStoreNames.contains(name));

const stores = {
  needed: (database: IDBDatabase) => missing(database).length > 0,
  apply: (database: IDBDatabase) => {
    for (const name of missing(database))
      if (name === COPIES)
        database.createObjectStore(COPIES, { keyPath: 'key' });
      else database.createObjectStore(name);
  },
};

const opened = (database: IDBConnection) =>
  Effect.runPromise(database.upgrade([stores])).then(() => database.open());

const asked = <A>(
  database: IDBConnection,
  store: string,
  mode: IDBTransactionMode,
  ask: (store: IDBObjectStore) => IDBRequest<A>,
) =>
  opened(database).then(
    (open) =>
      new Promise<A>((resolve, reject) => {
        const request = ask(open.transaction(store, mode).objectStore(store));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }),
  );

const chunksOf = (key: string) => IDBKeyRange.bound(`${key}#`, `${key}#￿`);

const chunkKey = (key: string, at: number) =>
  `${key}#${String(at).padStart(6, '0')}`;

const nameOf = (key: string) => `${key.replace(/[^\w-]/g, '_')}.mp4`;

const canWriteFiles = () =>
  typeof FileSystemFileHandle !== 'undefined' &&
  'createWritable' in FileSystemFileHandle.prototype;

const inFiles = async (
  folder: FileSystemDirectoryHandle,
  key: string,
): Promise<Sink> => {
  const handle = await folder.getFileHandle(nameOf(key), { create: true });
  const writable = await handle.createWritable();
  return {
    write: (chunk) => writable.write(chunk as Uint8Array<ArrayBuffer>),
    close: () => writable.close(),
    abort: async () => {
      await writable.abort().catch(() => undefined);
      await folder.removeEntry(nameOf(key)).catch(() => undefined);
    },
  };
};

const inDatabase = (database: IDBConnection, key: string): Sink => {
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
    await asked(database, CHUNKS, 'readwrite', (store) =>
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
      await asked(database, CHUNKS, 'readwrite', (store) =>
        store.delete(chunksOf(key)),
      ).catch(() => undefined);
    },
  };
};

const dropped = async (
  folder: FileSystemDirectoryHandle | null,
  database: IDBConnection | null,
  key: string,
) => {
  await folder?.removeEntry(nameOf(key)).catch(() => undefined);
  if (database === null) return;
  await asked(database, CHUNKS, 'readwrite', (store) =>
    store.delete(chunksOf(key)),
  ).catch(() => undefined);
  await asked(database, COPIES, 'readwrite', (store) =>
    store.delete(key),
  ).catch(() => undefined);
};

const fileFor = async (
  folder: FileSystemDirectoryHandle | null,
  database: IDBConnection | null,
  key: string,
): Promise<Blob> => {
  const file = await (folder === null
    ? Promise.resolve(null)
    : folder
        .getFileHandle(nameOf(key))
        .then((handle) => handle.getFile())
        .catch(() => null));
  if (file !== null) return file;
  const chunks =
    database === null
      ? []
      : await asked<Array<Blob>>(database, CHUNKS, 'readonly', (store) =>
          store.getAll(chunksOf(key)),
        );
  if (chunks.length === 0) throw new Error('This video is not kept here');
  return new Blob(chunks, { type: TYPE });
};

const whyOf = (cause: unknown) =>
  new OfflineFailed({
    why: cause instanceof Error ? cause.message : String(cause),
  });

const forgetLegacy = Effect.promise(async () => {
  if (typeof indexedDB !== 'undefined')
    await new Promise<void>((done) => {
      const deleting = indexedDB.deleteDatabase(LEGACY_DATABASE);
      deleting.onsuccess = () => done();
      deleting.onerror = () => done();
      deleting.onblocked = () => done();
    });
  await globalThis.navigator?.storage
    ?.getDirectory?.()
    .then((root) => root.removeEntry(LEGACY_FOLDER, { recursive: true }))
    .catch(() => undefined);
});

const folderOf = (at: FilesAt) =>
  canWriteFiles() ? at.directory : Effect.succeed(null);

export const layer = Layer.effect(
  Offline,
  Effect.gen(function* () {
    const files = yield* Files;
    yield* Effect.forkScoped(forgetLegacy);
    const loaded = new Map<
      string,
      Effect.Effect<SubscriptionRef.SubscriptionRef<ReadonlyArray<Copy>>>
    >();
    const load = (computer: string) =>
      Effect.gen(function* () {
        const { database } = files.at(computer);
        const found = yield* Effect.promise(() =>
          database === null
            ? Promise.resolve([] as Array<Copy>)
            : asked<Array<Copy>>(database, COPIES, 'readonly', (store) =>
                store.getAll(),
              ).catch(() => [] as Array<Copy>),
        );
        const unfinished = found.filter(({ state }) => state !== 'kept');
        if (unfinished.length > 0) {
          const folder = yield* folderOf(files.at(computer));
          yield* Effect.promise(() =>
            Promise.all(
              unfinished.map(({ key }) => dropped(folder, database, key)),
            ),
          );
        }
        return yield* SubscriptionRef.make<ReadonlyArray<Copy>>(
          found.filter(({ state }) => state === 'kept'),
        );
      });
    const listOf = (computer: string) => {
      let found = loaded.get(computer);
      if (found === undefined) {
        found = Effect.runSync(Effect.cached(load(computer)));
        loaded.set(computer, found);
      }
      return found;
    };
    const shownIn =
      (list: SubscriptionRef.SubscriptionRef<ReadonlyArray<Copy>>) =>
      (copy: Copy | null, key: string) =>
        Effect.runSync(
          SubscriptionRef.update(list, (now) => [
            ...now.filter((each) => each.key !== key),
            ...(copy === null ? [] : [copy]),
          ]),
        );
    return {
      copies: (computer) =>
        computer === ''
          ? Stream.make([])
          : Stream.unwrap(
              Effect.map(listOf(computer), SubscriptionRef.changes),
            ),
      keep: ({ computer, key, title, url }) =>
        Effect.gen(function* () {
          const at = files.at(computer);
          const { database } = at;
          if (database === null)
            return yield* new OfflineFailed({
              why: 'This browser can’t keep videos',
            });
          const shown = shownIn(yield* listOf(computer));
          const folder = yield* folderOf(at);
          yield* Effect.tryPromise({
            try: async (signal) => {
              void navigator.storage?.persist?.().catch(() => false);
              const keeping: Copy = {
                key,
                title,
                state: 'keeping',
                progress: 0,
                size: null,
              };
              shown(keeping, key);
              await asked(database, COPIES, 'readwrite', (store) =>
                store.put(keeping),
              );
              const sink =
                folder === null
                  ? inDatabase(database, key)
                  : await inFiles(folder, key);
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
                await asked(database, COPIES, 'readwrite', (store) =>
                  store.put(kept),
                );
                shown(kept, key);
              } catch (cause) {
                await sink.abort();
                await dropped(folder, database, key);
                shown(null, key);
                throw cause;
              }
            },
            catch: whyOf,
          });
        }),
      remove: ({ computer, key }: At) =>
        Effect.gen(function* () {
          const at = files.at(computer);
          const shown = shownIn(yield* listOf(computer));
          const folder = yield* folderOf(at);
          yield* Effect.promise(() => dropped(folder, at.database, key));
          shown(null, key);
        }),
      open: ({ computer, key }: At) =>
        Effect.gen(function* () {
          const at = files.at(computer);
          const folder = yield* folderOf(at);
          return yield* Effect.tryPromise({
            try: async () =>
              URL.createObjectURL(await fileFor(folder, at.database, key)),
            catch: whyOf,
          });
        }),
      close: (src) => Effect.sync(() => URL.revokeObjectURL(src)),
    };
  }),
);
