import {
  access,
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { dirname, join, normalize, sep } from 'node:path';
import { Effect, Layer } from 'effect';
import { EdgeFailed } from '../../programs/contract/index.ts';
import { Disk } from '../contract/index.ts';

const sizeOf = async (path: string): Promise<number> => {
  const found = await stat(path).catch(() => null);
  if (found === null) return 0;
  if (!found.isDirectory()) return found.size;
  const entries = await readdir(path);
  const sizes = await Promise.all(
    entries.map((entry) => sizeOf(join(path, entry))),
  );
  return sizes.reduce((all, size) => all + size, 0);
};

const inside = (root: string) => (path: string) => {
  const full = normalize(join(root, path));
  if (full !== root && !full.startsWith(`${root}${sep}`))
    throw new Error(`${path} is outside ${root}`);
  return full;
};

export const diskAt = (root: string) => {
  const at = inside(normalize(root));
  const attempt = <A>(message: string, run: () => Promise<A>) =>
    Effect.tryPromise({ try: run, catch: EdgeFailed.failedWith(message) });
  return Layer.succeed(
    Disk,
    Disk.of({
      at,
      read: (path) =>
        attempt(`Could not read ${path}`, async () => {
          const bytes = await readFile(at(path));
          return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.length);
        }),
      readText: (path) =>
        attempt(`Could not read ${path}`, () => readFile(at(path), 'utf8')),
      write: (path, content) =>
        attempt(`Could not write ${path}`, async () => {
          const file = at(path);
          await mkdir(dirname(file), { recursive: true });
          await writeFile(`${file}.part`, content);
          await rename(`${file}.part`, file);
        }),
      exists: (path) =>
        Effect.promise(() =>
          access(at(path)).then(
            () => true,
            () => false,
          ),
        ),
      move: (from, to) =>
        attempt(`Could not move ${from} to ${to}`, async () => {
          await mkdir(dirname(at(to)), { recursive: true });
          await rename(at(from), at(to));
        }),
      remove: (path) =>
        Effect.promise(() => rm(at(path), { recursive: true, force: true })),
      folder: (path) =>
        attempt(`Could not make ${path}`, () =>
          mkdir(at(path), { recursive: true }),
        ).pipe(Effect.asVoid),
      size: (path) => Effect.promise(() => sizeOf(at(path))),
    }),
  );
};

export const diskFromEnv = Layer.unwrap(
  Effect.gen(function* () {
    const root = process.env['PLUGIN_DATA'];
    if (root === undefined || root === '')
      return yield* new EdgeFailed({
        message: 'PLUGIN_DATA is not set: ke-connect sets it',
      });
    yield* Effect.tryPromise({
      try: () => mkdir(root, { recursive: true }),
      catch: EdgeFailed.failedWith(`Could not make ${root}`),
    });
    return diskAt(root);
  }),
);
