import { existsSync, mkdirSync } from 'node:fs';
import {
  mkdir,
  readdir,
  realpath,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { Effect, Layer } from 'effect';
import { Disk, DiskFailed, type Inside, type Look } from '../contract/index.ts';

const SCRATCH = 'scratch';
const WORKTREES = 'worktrees';
const ATTACHMENTS = 'attachments';
const LIST_WITHIN = '5 seconds';

const fileOf = (command: string) =>
  process.platform === 'win32' ? `${command}.exe` : command;

const onPath = (command: string): string | null =>
  (process.env['PATH'] ?? '')
    .split(delimiter)
    .filter((folder) => folder !== '')
    .map((folder) => join(folder, fileOf(command)))
    .find(existsSync) ?? null;

const dataFolder = (name: string) => () => {
  const folder = join(process.env['PLUGIN_DATA'] ?? tmpdir(), name);
  mkdirSync(folder, { recursive: true });
  return folder;
};

const codeOf = (error: unknown) =>
  typeof error === 'object' && error !== null && 'code' in error
    ? String(error.code)
    : '';

const kindOf = (error: unknown): DiskFailed['kind'] => {
  const code = codeOf(error);
  if (['EACCES', 'EPERM', 'EROFS'].includes(code)) return 'denied';
  if (code === 'EEXIST') return 'exists';
  if (code === 'ENOENT' || code === 'ENOTDIR') return 'missing';
  return 'other';
};

const failed = (error: unknown) =>
  new DiskFailed({ kind: kindOf(error), detail: String(error) });

const look = async (path: string): Promise<Look> => {
  try {
    const real = await realpath(path);
    return (await stat(real)).isDirectory()
      ? { _tag: 'Folder', path: real }
      : { _tag: 'Missing' };
  } catch (error) {
    return kindOf(error) === 'denied'
      ? { _tag: 'Denied' }
      : { _tag: 'Missing' };
  }
};

const folders = async (path: string): Promise<ReadonlyArray<Inside>> => {
  const entries = await readdir(path, { withFileTypes: true });
  const found = await Promise.all(
    entries.map(async (entry): Promise<Inside | null> => {
      const at = join(path, entry.name);
      if (entry.isDirectory()) return { name: entry.name, path: at };
      if (!entry.isSymbolicLink()) return null;
      const linked = await look(at);
      return linked._tag === 'Folder'
        ? { name: entry.name, path: linked.path }
        : null;
    }),
  );
  return found.filter((inside) => inside !== null);
};

export const DiskReal = Layer.succeed(
  Disk,
  Disk.of({
    find: (command) => Effect.sync(() => onPath(command)),
    scratch: Effect.sync(dataFolder(SCRATCH)),
    home: Effect.promise(() => realpath(homedir()).catch(() => homedir())),
    worktrees: Effect.sync(dataFolder(WORKTREES)),
    attachments: Effect.sync(dataFolder(ATTACHMENTS)),
    look: (path) => Effect.promise(() => look(path)),
    folders: (path) =>
      Effect.tryPromise({ try: () => folders(path), catch: failed }).pipe(
        Effect.timeoutOrElse({
          duration: LIST_WITHIN,
          orElse: () =>
            Effect.fail(
              new DiskFailed({ kind: 'slow', detail: `listing ${path}` }),
            ),
        }),
      ),
    make: (path) =>
      Effect.tryPromise({ try: () => mkdir(path), catch: failed }),
    save: (path, bytes) =>
      Effect.tryPromise({
        try: async () => {
          await mkdir(dirname(path), { recursive: true });
          await writeFile(path, bytes);
        },
        catch: failed,
      }),
    remove: (path) =>
      Effect.tryPromise({
        try: () => rm(path, { recursive: true, force: true }),
        catch: failed,
      }),
  }),
);
