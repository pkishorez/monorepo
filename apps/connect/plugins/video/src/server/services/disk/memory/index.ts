import { Effect, Layer } from 'effect';
import { EdgeFailed } from '../../programs/contract/index.ts';
import { Disk } from '../contract/index.ts';

const under = (path: string) => (key: string) =>
  key === path || key.startsWith(`${path}/`);

export const memoryDisk = (files: Files = new Map()) => {
  const missing = (path: string) =>
    new EdgeFailed({ message: `${path} is not there` });
  const read = (path: string) =>
    Effect.suspend(() => {
      const bytes = files.get(path);
      return bytes === undefined
        ? Effect.fail(missing(path))
        : Effect.succeed(bytes);
    });
  return Layer.succeed(
    Disk,
    Disk.of({
      at: (path) => path,
      read,
      readText: (path) =>
        Effect.map(read(path), (bytes) => new TextDecoder().decode(bytes)),
      write: (path, content) =>
        Effect.sync(() => {
          files.set(
            path,
            typeof content === 'string'
              ? new TextEncoder().encode(content)
              : content,
          );
        }),
      exists: (path) => Effect.sync(() => [...files.keys()].some(under(path))),
      move: (from, to) =>
        Effect.suspend(() => {
          const moved = [...files.keys()].filter(under(from));
          if (moved.length === 0) return Effect.fail(missing(from));
          for (const key of moved) {
            files.set(`${to}${key.slice(from.length)}`, files.get(key)!);
            files.delete(key);
          }
          return Effect.void;
        }),
      remove: (path) =>
        Effect.sync(() => {
          for (const key of [...files.keys()].filter(under(path)))
            files.delete(key);
        }),
      folder: () => Effect.void,
      size: (path) =>
        Effect.sync(() =>
          [...files.entries()]
            .filter(([key]) => under(path)(key))
            .reduce((all, [, bytes]) => all + bytes.byteLength, 0),
        ),
    }),
  );
};

export type Files = Map<string, Uint8Array>;
