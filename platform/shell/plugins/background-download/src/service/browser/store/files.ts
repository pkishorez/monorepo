import { OpfsFiles, type FileStore } from '@kestack/opfs-files';
import { PluginError } from '../../../contract/index.ts';

const CACHE = 'kestack-downloads';
const OPFS_FOLDER = ['kestack-downloads'] as const;

const keyOf = (id: string): string =>
  `https://kestack-background-download.invalid/${encodeURIComponent(id)}`;

const fileNameOf = (id: string): string => `${id.replace(/[^\w-]/g, '_')}.bin`;

const cache = (): Promise<Cache> => {
  const storage = globalThis.caches as CacheStorage | undefined;
  return storage === undefined
    ? Promise.reject(
        new PluginError('Unsupported', 'Cache Storage is not available here.'),
      )
    : storage.open(CACHE);
};

const describing = (headers: Headers): Headers => {
  const kept = new Headers();
  for (const name of ['content-type', 'content-disposition']) {
    const value = headers.get(name);
    if (value !== null) kept.set(name, value);
  }
  return kept;
};

let overrideOpfs: FileStore | null | undefined;

export const setOpfsStoreForTests = (store: FileStore | null | undefined) => {
  overrideOpfs = store;
};

export const opfsStore = (): FileStore | null => {
  if (overrideOpfs !== undefined) return overrideOpfs;
  return OpfsFiles.available() ? OpfsFiles.open(OPFS_FOLDER) : null;
};

export const saveFile = async (
  id: string,
  response: Response,
): Promise<void> => {
  const stored = new Response(response.body, {
    status: 200,
    headers: describing(response.headers),
  });
  await (await cache()).put(keyOf(id), stored);
};

export const readFile = async (
  id: string,
  contentType?: string | null,
): Promise<Response | undefined> => {
  const opfs = opfsStore();
  if (opfs !== null) {
    const file = await opfs.openFile(fileNameOf(id), contentType ?? undefined);
    if (file !== null) {
      return new Response(file, {
        status: 200,
        headers: {
          'content-type':
            contentType ?? (file.type || 'application/octet-stream'),
        },
      });
    }
  }
  return (await cache()).match(keyOf(id));
};

export const readBlob = async (
  id: string,
  contentType?: string | null,
): Promise<Blob | undefined> => {
  const opfs = opfsStore();
  if (opfs !== null) {
    const file = await opfs.openFile(fileNameOf(id), contentType ?? undefined);
    if (file !== null) return file;
  }
  const cached = await (await cache()).match(keyOf(id));
  return cached === undefined ? undefined : cached.blob();
};

export const writeChunk = async (
  id: string,
  offset: number,
  bytes: Uint8Array,
): Promise<number> => {
  const opfs = opfsStore();
  if (opfs === null)
    throw new PluginError('Unsupported', 'OPFS is not available here.');
  return opfs.writeChunk(fileNameOf(id), offset, bytes);
};

export const resetOpfsFile = async (id: string): Promise<void> => {
  const opfs = opfsStore();
  if (opfs === null) return;
  await opfs.replace(fileNameOf(id), new Uint8Array(0));
};

export const opfsFileSize = async (id: string): Promise<number> => {
  const opfs = opfsStore();
  if (opfs === null) return 0;
  return opfs.size(fileNameOf(id));
};

export const dropFile = async (id: string): Promise<void> => {
  const opfs = opfsStore();
  if (opfs !== null) await opfs.remove(fileNameOf(id)).catch(() => {});
  const storage = globalThis.caches as CacheStorage | undefined;
  if (storage !== undefined) {
    await (await storage.open(CACHE)).delete(keyOf(id)).catch(() => {});
  }
};
