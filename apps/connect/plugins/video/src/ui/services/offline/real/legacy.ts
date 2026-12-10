import { Option, Schema } from 'effect';

const VIDEO = '.mp4';

const RECORD = '.json';

const OldRecord = Schema.Struct({
  key: Schema.String,
  title: Schema.String,
  size: Schema.Finite,
});

const oldJson = Schema.fromJsonString(OldRecord);

const keptJson = Schema.fromJsonString(
  Schema.Struct({
    key: Schema.String,
    title: Schema.String,
    size: Schema.Finite,
    file: Schema.String,
  }),
);

const stemOf = (key: string) => key.replace(/[^\w-]/g, '_');

const namesIn = async (folder: FileSystemDirectoryHandle) => {
  const names: Array<string> = [];
  for await (const name of (
    folder as unknown as { keys: () => AsyncIterable<string> }
  ).keys())
    names.push(name);
  return names;
};

const fileIn = (folder: FileSystemDirectoryHandle, name: string) =>
  folder
    .getFileHandle(name)
    .then((handle) => handle.getFile())
    .catch(() => null);

const written = async (
  folder: FileSystemDirectoryHandle,
  name: string,
  text: string,
) => {
  const handle = await folder.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  await writable.write(text);
  await writable.close();
};

export const upgraded = async (
  folder: FileSystemDirectoryHandle,
): Promise<number> => {
  let count = 0;
  for (const name of await namesIn(folder)) {
    if (!name.endsWith(RECORD) || name.endsWith('.keeping.json')) continue;
    const stem = name.slice(0, -RECORD.length);
    const text = await fileIn(folder, name).then(
      (file) => file?.text() ?? null,
    );
    if (text === null) continue;
    const parsed = Option.getOrNull(Schema.decodeUnknownOption(oldJson)(text));
    if (parsed === null || stemOf(parsed.key) !== stem) continue;
    if ((JSON.parse(text) as { file?: unknown }).file !== undefined) continue;
    const video = await fileIn(folder, `${stem}${VIDEO}`);
    if (video === null || video.size !== parsed.size) continue;
    await written(
      folder,
      name,
      Schema.encodeSync(keptJson)({ ...parsed, file: `${stem}${VIDEO}` }),
    ).catch(() => undefined);
    count += 1;
  }
  return count;
};
