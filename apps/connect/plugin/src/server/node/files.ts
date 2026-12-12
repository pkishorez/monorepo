import { createReadStream } from 'node:fs';
import { mkdir, open, readdir, rename, rm } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { Effect, Stream } from 'effect';
import {
  cleanPath,
  FileFailed,
  type FilesService,
  filesUrl,
} from '../services.js';

export const FILES_FOLDER = 'files';

export const FILES_DOOR = '/files';

const failedAt = (path: string) => (cause: unknown) =>
  new FileFailed({
    path,
    why: cause instanceof Error ? cause.message : String(cause),
  });

const writeAll = <E>(
  file: string,
  data: Uint8Array | Stream.Stream<Uint8Array, E>,
  path: string,
): Effect.Effect<void, FileFailed | E> =>
  Effect.acquireUseRelease(
    Effect.tryPromise({
      try: async () => {
        await mkdir(dirname(file), { recursive: true });
        return open(`${file}.writing`, 'w');
      },
      catch: failedAt(path),
    }),
    (handle) =>
      (data instanceof Uint8Array ? Stream.make(data) : data).pipe(
        Stream.runForEach((chunk) =>
          Effect.tryPromise({
            try: () => handle.write(chunk),
            catch: failedAt(path),
          }),
        ),
        Effect.andThen(
          Effect.tryPromise({
            try: async () => {
              await handle.close();
              await rename(`${file}.writing`, file);
            },
            catch: failedAt(path),
          }),
        ),
      ),
    (handle) => Effect.promise(() => handle.close().catch(() => undefined)),
  );

export const diskFiles = (folder: string, computer: string): FilesService => {
  const at = (path: string) =>
    Effect.map(cleanPath(path), (clean) => join(folder, clean));
  return {
    write: (path, data) =>
      Effect.flatMap(at(path), (file) => writeAll(file, data, path)),
    read: (path) =>
      Stream.unwrap(
        Effect.map(at(path), (file) =>
          Stream.fromAsyncIterable(
            createReadStream(file) as AsyncIterable<Uint8Array>,
            failedAt(path),
          ),
        ),
      ),
    remove: (path) =>
      Effect.flatMap(at(path), (file) =>
        Effect.tryPromise({ try: () => rm(file), catch: failedAt(path) }),
      ),
    list: (inside = '') =>
      Effect.tryPromise({
        try: async () => {
          const root = join(folder, inside);
          const entries = await readdir(root, {
            recursive: true,
            withFileTypes: true,
          }).catch(() => []);
          return entries
            .filter(
              (entry) => entry.isFile() && !entry.name.endsWith('.writing'),
            )
            .map((entry) =>
              relative(folder, join(entry.parentPath, entry.name))
                .split(sep)
                .join('/'),
            )
            .sort();
        },
        catch: failedAt(inside),
      }),
    url: (path) => filesUrl(computer, path),
    onDisk: at,
  };
};
