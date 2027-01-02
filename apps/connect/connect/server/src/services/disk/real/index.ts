import { constants } from 'node:fs';
import {
  lstat,
  mkdir,
  open,
  readdir,
  realpath,
  rename,
  rm,
} from 'node:fs/promises';
import type { FileHandle } from 'node:fs/promises';
import { dirname } from 'node:path';
import { Effect, Layer, Stream } from 'effect';
import { Disk, DISK_IS_FULL, DiskFailed } from '../contract/index.ts';

const ONLY_THE_USER = { folder: 0o700, file: 0o600 };

const CHUNK = 256 * 1024;

const { O_APPEND, O_CREAT, O_NOFOLLOW, O_NONBLOCK, O_RDONLY, O_WRONLY } =
  constants;

const codeOf = (error: unknown) =>
  error instanceof Error && 'code' in error ? error.code : null;

const failed = (error: unknown) => {
  const code = codeOf(error);
  return new DiskFailed({
    message:
      code === 'ENOSPC' || code === 'EDQUOT'
        ? DISK_IS_FULL
        : `This Computer could not use a file: ${code ?? error}`,
  });
};

const doing = <A>(work: () => Promise<A>) =>
  Effect.uninterruptible(Effect.tryPromise({ try: work, catch: failed }));

const orNull = <A>(work: () => Promise<A>) =>
  Effect.orElseSucceed(Effect.tryPromise(work), () => null);

const unlessMissing = <A, B>(work: Promise<A>, missing: B) =>
  work.catch((error: unknown) => {
    const code = codeOf(error);
    if (code === 'ENOENT' || code === 'ENOTDIR') return missing;
    throw error;
  });

const madeFolderOf = (path: string) =>
  mkdir(dirname(path), { recursive: true, mode: ONLY_THE_USER.folder });

const writing = async (
  path: string,
  flags: number,
  write: (file: FileHandle) => Promise<void>,
) => {
  const file = await open(
    path,
    O_WRONLY | O_CREAT | O_NOFOLLOW | flags,
    ONLY_THE_USER.file,
  );
  try {
    await write(file);
  } finally {
    await file.close();
  }
};

const opened = (path: string) =>
  Effect.acquireRelease(
    doing(async () => {
      const file = await open(path, O_RDONLY | O_NOFOLLOW | O_NONBLOCK);
      if ((await file.stat()).isFile()) return file;
      await file.close();
      throw new Error('it is not a file');
    }),
    (file) => Effect.promise(() => file.close()),
  );

export const nodeDiskLayer = Layer.succeed(Disk)({
  realPath: (path) => orNull(() => realpath(path)),
  look: (path) =>
    doing(async () => {
      const found = await unlessMissing(lstat(path), null);
      return found?.isFile() === true
        ? { bytes: found.size, changedAt: found.mtimeMs }
        : null;
    }),
  list: (folder) => doing(() => unlessMissing(readdir(folder), [])),
  read: (path, { at, bytes }) =>
    Stream.unwrap(
      Effect.map(opened(path), (file) =>
        Stream.unfold(0, (read) =>
          Effect.map(
            doing(() =>
              file.read({
                buffer: new Uint8Array(Math.min(CHUNK, bytes - read)),
                position: at + read,
              }),
            ),
            ({ buffer, bytesRead }) =>
              bytesRead === 0
                ? undefined
                : ([buffer.subarray(0, bytesRead), read + bytesRead] as const),
          ),
        ),
      ),
    ),
  write: (path, data) =>
    doing(async () => {
      await madeFolderOf(path);
      const fresh = `${path}.new`;
      await rm(fresh, { force: true });
      await writing(fresh, 0, (file) => file.writeFile(data));
      await rename(fresh, path);
    }),
  append: (path, data) =>
    doing(async () => {
      await madeFolderOf(path);
      await writing(path, O_APPEND, (file) => file.appendFile(data));
    }),
  move: (from, to) =>
    doing(async () => {
      await madeFolderOf(to);
      await rename(from, to);
    }),
  remove: (path) => doing(() => rm(path, { recursive: true, force: true })),
});
