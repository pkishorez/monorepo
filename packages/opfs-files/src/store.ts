import { type OpfsWriter, writerHere } from './worker.ts';

type StorageHolder = {
  readonly storage?: {
    readonly getDirectory?: () => Promise<FileSystemDirectoryHandle>;
  };
};

export interface FileStore {
  readonly folder: ReadonlyArray<string>;
  readonly size: (name: string) => Promise<number>;
  readonly writeChunk: (
    name: string,
    offset: number,
    bytes: Uint8Array,
  ) => Promise<number>;
  readonly replace: (name: string, bytes: Uint8Array) => Promise<number>;
  readonly openFile: (name: string, type?: string) => Promise<File | null>;
  readonly readText: (name: string) => Promise<string | null>;
  readonly remove: (name: string) => Promise<void>;
  readonly list: () => Promise<ReadonlyArray<string>>;
  readonly usage: () => Promise<number>;
}

export interface OpenFolderOptions {
  readonly directory?: () => Promise<FileSystemDirectoryHandle | null>;
  readonly writer?: () => OpfsWriter | null;
}

export const folderAt = async (
  path: ReadonlyArray<string>,
  create: boolean,
): Promise<FileSystemDirectoryHandle | null> => {
  const storage = (globalThis.navigator as StorageHolder | undefined)?.storage;
  const getDirectory = storage?.getDirectory;
  if (getDirectory === undefined) return null;
  try {
    let folder = await getDirectory.call(storage);
    for (const name of path)
      folder = await folder.getDirectoryHandle(name, { create });
    return folder;
  } catch {
    return null;
  }
};

const namesIn = async (
  folder: FileSystemDirectoryHandle,
): Promise<Array<string>> => {
  const names: Array<string> = [];
  for await (const name of (
    folder as unknown as { keys: () => AsyncIterable<string> }
  ).keys())
    names.push(name);
  return names;
};

export const keepFolders = async (
  path: ReadonlyArray<string>,
  keep: ReadonlyArray<string>,
): Promise<void> => {
  const folder = await folderAt(path, false);
  if (folder === null) return;
  const kept = new Set(keep);
  for (const name of await namesIn(folder)) {
    if (!kept.has(name))
      await folder
        .removeEntry(name, { recursive: true })
        .catch(() => undefined);
  }
};

export const openOpfsFolder = (
  folder: ReadonlyArray<string>,
  options: OpenFolderOptions = {},
): FileStore => {
  const getDir = options.directory ?? (() => folderAt(folder, true));
  const getWriter = options.writer ?? writerHere;

  const requireWriter = (): OpfsWriter => {
    const writer = getWriter();
    if (writer === null)
      throw new Error('OPFS writer is not available in this environment.');
    return writer;
  };

  return {
    folder,
    size: async (name) => {
      const dir = await getDir();
      if (dir !== null) {
        try {
          const handle = await dir.getFileHandle(name);
          return (await handle.getFile()).size;
        } catch {
          return 0;
        }
      }
      const writer = getWriter();
      return writer === null ? 0 : writer.size(folder, name);
    },
    writeChunk: (name, offset, bytes) =>
      requireWriter().write(folder, name, offset, bytes),
    replace: (name, bytes) => requireWriter().replace(folder, name, bytes),
    openFile: async (name, type) => {
      const dir = await getDir();
      if (dir === null) return null;
      try {
        const handle = await dir.getFileHandle(name);
        const file = await handle.getFile();
        if (type !== undefined && type !== '' && file.type !== type)
          return new File([file], file.name, {
            type,
            lastModified: file.lastModified,
          });
        return file;
      } catch {
        return null;
      }
    },
    readText: async (name) => {
      const dir = await getDir();
      if (dir === null) return null;
      try {
        const handle = await dir.getFileHandle(name);
        return await (await handle.getFile()).text();
      } catch {
        return null;
      }
    },
    remove: async (name) => {
      const dir = await getDir();
      if (dir === null) return;
      await dir.removeEntry(name).catch(() => undefined);
    },
    list: async () => {
      const dir = await getDir();
      if (dir === null) return [];
      return namesIn(dir).catch(() => []);
    },
    usage: async () => {
      const dir = await getDir();
      if (dir === null) return 0;
      let total = 0;
      for (const name of await namesIn(dir).catch(() => [])) {
        try {
          const handle = await dir.getFileHandle(name);
          total += (await handle.getFile()).size;
        } catch {
          continue;
        }
      }
      return total;
    },
  };
};

export const memoryFileStore = (
  folder: ReadonlyArray<string> = ['memory'],
): FileStore => {
  const files = new Map<string, Uint8Array<ArrayBuffer>>();

  return {
    folder,
    size: async (name) => files.get(name)?.byteLength ?? 0,
    writeChunk: async (name, offset, bytes) => {
      const existing = files.get(name) ?? new Uint8Array(0);
      const end = offset + bytes.byteLength;
      const next = new Uint8Array(Math.max(existing.byteLength, end));
      next.set(existing, 0);
      next.set(bytes, offset);
      files.set(name, next);
      return next.byteLength;
    },
    replace: async (name, bytes) => {
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      files.set(name, copy);
      return copy.byteLength;
    },
    openFile: async (name, type = 'application/octet-stream') => {
      const data = files.get(name);
      if (data === undefined) return null;
      return new File([data], name, { type });
    },
    readText: async (name) => {
      const data = files.get(name);
      if (data === undefined) return null;
      return new TextDecoder().decode(data);
    },
    remove: async (name) => {
      files.delete(name);
    },
    list: async () => [...files.keys()],
    usage: async () => {
      let total = 0;
      for (const data of files.values()) total += data.byteLength;
      return total;
    },
  };
};

export const OpfsFiles = {
  open: openOpfsFolder,
  memory: memoryFileStore,
  folderAt,
  keepFolders,
  available: () => writerHere() !== null,
} as const;
