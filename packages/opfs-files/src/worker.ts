export const CHUNK_SIZE = 2 * 1024 * 1024;

export interface OpfsWriter {
  readonly size: (
    folder: ReadonlyArray<string>,
    name: string,
  ) => Promise<number>;
  readonly write: (
    folder: ReadonlyArray<string>,
    name: string,
    at: number,
    bytes: Uint8Array,
  ) => Promise<number>;
  readonly replace: (
    folder: ReadonlyArray<string>,
    name: string,
    bytes: Uint8Array,
  ) => Promise<number>;
}

type Asked = {
  readonly id: number;
  readonly kind: 'size' | 'write' | 'replace';
  readonly folder: ReadonlyArray<string>;
  readonly name: string;
  readonly at: number;
  readonly bytes: Uint8Array | null;
};

type Answered = {
  readonly id: number;
  readonly size?: number;
  readonly why?: string;
};

interface SyncHandle {
  readonly getSize: () => number;
  readonly write: (bytes: Uint8Array, options: { at: number }) => number;
  readonly truncate: (size: number) => void;
  readonly flush: () => void;
  readonly close: () => void;
}

function writerMain() {
  const scope = self as unknown as {
    onmessage: ((event: MessageEvent<Asked>) => void) | null;
    postMessage: (answer: Answered) => void;
    navigator: {
      storage: { getDirectory: () => Promise<FileSystemDirectoryHandle> };
    };
  };
  scope.onmessage = async ({ data }) => {
    let handle: SyncHandle | null = null;
    try {
      let folder = await scope.navigator.storage.getDirectory();
      for (const name of data.folder)
        folder = await folder.getDirectoryHandle(name, { create: true });
      const file = await folder.getFileHandle(data.name, { create: true });
      handle = await (
        file as unknown as { createSyncAccessHandle: () => Promise<SyncHandle> }
      ).createSyncAccessHandle();
      if (data.kind === 'replace') handle.truncate(0);
      if (data.bytes !== null)
        handle.write(data.bytes, { at: data.kind === 'replace' ? 0 : data.at });
      if (data.kind !== 'size') handle.flush();
      scope.postMessage({ id: data.id, size: handle.getSize() });
    } catch (cause) {
      scope.postMessage({
        id: data.id,
        why: cause instanceof Error ? cause.message : String(cause),
      });
    } finally {
      handle?.close();
    }
  };
}

export const opfsAvailable = (): boolean =>
  typeof Worker !== 'undefined' &&
  typeof Blob !== 'undefined' &&
  typeof URL !== 'undefined' &&
  typeof URL.createObjectURL === 'function' &&
  typeof navigator !== 'undefined' &&
  typeof (
    navigator as { readonly storage?: { readonly getDirectory?: unknown } }
  ).storage?.getDirectory === 'function';

let cachedWriter: OpfsWriter | null | undefined;

export const writerHere = (): OpfsWriter | null => {
  if (cachedWriter !== undefined) return cachedWriter;
  if (!opfsAvailable()) return (cachedWriter = null);
  const source = URL.createObjectURL(
    new Blob([`(${writerMain.toString()})()`], { type: 'text/javascript' }),
  );
  const worker = new Worker(source, { name: 'kestack-opfs-files' });
  const waiting = new Map<number, (answer: Answered) => void>();
  let next = 0;
  worker.onmessage = ({ data }: MessageEvent<Answered>) =>
    waiting.get(data.id)?.(data);
  const ask = (asked: Omit<Asked, 'id'>) =>
    new Promise<number>((done, failed) => {
      const id = (next += 1);
      waiting.set(id, (answer) => {
        waiting.delete(id);
        if (answer.why !== undefined) failed(new Error(answer.why));
        else done(answer.size ?? 0);
      });
      const transfer =
        asked.bytes === null
          ? []
          : asked.bytes.byteOffset === 0 &&
              asked.bytes.byteLength === asked.bytes.buffer.byteLength
            ? [asked.bytes.buffer]
            : [asked.bytes.slice().buffer];
      const payload =
        asked.bytes === null
          ? asked
          : asked.bytes.byteOffset === 0 &&
              asked.bytes.byteLength === asked.bytes.buffer.byteLength
            ? asked
            : { ...asked, bytes: new Uint8Array(transfer[0]!) };
      worker.postMessage({ ...payload, id }, transfer);
    });
  return (cachedWriter = {
    size: (folder, name) =>
      ask({ kind: 'size', folder, name, at: 0, bytes: null }),
    write: (folder, name, at, bytes) =>
      ask({ kind: 'write', folder, name, at, bytes }),
    replace: (folder, name, bytes) =>
      ask({ kind: 'replace', folder, name, at: 0, bytes }),
  });
};
