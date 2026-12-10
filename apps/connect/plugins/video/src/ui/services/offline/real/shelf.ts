import { Option, Schema } from 'effect';
import type { Copy } from '../contract/index.ts';

const VIDEO = '.mp4';

const RECORD = '.json';

const Record = Schema.Struct({
  key: Schema.String,
  title: Schema.String,
  size: Schema.Finite,
});

const RecordJson = Schema.fromJsonString(Record);

export interface Writing {
  readonly write: (chunk: Uint8Array) => Promise<void>;
  readonly kept: (record: {
    readonly key: string;
    readonly title: string;
    readonly size: number;
  }) => Promise<void>;
  readonly abort: () => Promise<void>;
}

const stemOf = (key: string) => key.replace(/[^\w-]/g, '_');

const namesIn = async (folder: FileSystemDirectoryHandle) => {
  const names = new Set<string>();
  for await (const name of (
    folder as unknown as { keys: () => AsyncIterable<string> }
  ).keys())
    names.add(name);
  return names;
};

const fileIn = (folder: FileSystemDirectoryHandle, name: string) =>
  folder
    .getFileHandle(name)
    .then((handle) => handle.getFile())
    .catch(() => null);

const removed = (folder: FileSystemDirectoryHandle, name: string) =>
  folder.removeEntry(name).catch(() => undefined);

const written = async (
  folder: FileSystemDirectoryHandle,
  name: string,
  text: string,
) => {
  const handle = await folder.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  try {
    await writable.write(text);
    await writable.close();
  } catch (cause) {
    await writable.abort().catch(() => undefined);
    throw cause;
  }
};

export const canWrite = () =>
  typeof FileSystemFileHandle !== 'undefined' &&
  'createWritable' in FileSystemFileHandle.prototype;

export const dropped = async (
  folder: FileSystemDirectoryHandle,
  key: string,
) => {
  await removed(folder, `${stemOf(key)}${RECORD}`);
  await removed(folder, `${stemOf(key)}${VIDEO}`);
};

const keptIn = async (
  folder: FileSystemDirectoryHandle,
  stem: string,
): Promise<Copy | null> => {
  const text = await fileIn(folder, `${stem}${RECORD}`).then(
    (file) => file?.text() ?? null,
  );
  const record =
    text === null
      ? null
      : Option.getOrNull(Schema.decodeUnknownOption(RecordJson)(text));
  const video = await fileIn(folder, `${stem}${VIDEO}`);
  if (
    record === null ||
    video === null ||
    video.size !== record.size ||
    stemOf(record.key) !== stem
  )
    return null;
  return { ...record, state: 'kept', progress: 1 };
};

export const listed = async (
  folder: FileSystemDirectoryHandle,
): Promise<Array<Copy>> => {
  const names = await namesIn(folder);
  const stems = new Set(
    [...names]
      .filter((name) => name.endsWith(VIDEO) || name.endsWith(RECORD))
      .map((name) => name.slice(0, name.lastIndexOf('.'))),
  );
  const copies: Array<Copy> = [];
  for (const stem of stems) {
    const copy = await keptIn(folder, stem);
    if (copy === null) {
      await removed(folder, `${stem}${RECORD}`);
      await removed(folder, `${stem}${VIDEO}`);
    } else copies.push(copy);
  }
  return copies;
};

export const writing = async (
  folder: FileSystemDirectoryHandle,
  key: string,
): Promise<Writing> => {
  await dropped(folder, key);
  const handle = await folder.getFileHandle(`${stemOf(key)}${VIDEO}`, {
    create: true,
  });
  const writable = await handle.createWritable();
  return {
    write: (chunk) => writable.write(chunk as Uint8Array<ArrayBuffer>),
    kept: async (record) => {
      await writable.close();
      await written(
        folder,
        `${stemOf(key)}${RECORD}`,
        Schema.encodeSync(RecordJson)(record),
      );
    },
    abort: async () => {
      await writable.abort().catch(() => undefined);
      await dropped(folder, key);
    },
  };
};

export const videoOf = async (
  folder: FileSystemDirectoryHandle,
  key: string,
): Promise<Blob> => {
  const copy = await keptIn(folder, stemOf(key));
  const file =
    copy === null ? null : await fileIn(folder, `${stemOf(key)}${VIDEO}`);
  if (file === null) throw new Error('This video is not kept here');
  return file;
};
