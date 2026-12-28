import type { Dirent } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { Effect } from 'effect';
import { FolderUnreadable } from '../contract/index.ts';
import type { FolderList } from '../contract/index.ts';
import { howToBuild, readPackage } from './app-package.ts';

const LEFT_OUT = new Set(['node_modules', 'dist']);

type Kind = FolderList['folders'][number]['kind'];

const kindOf = (folder: string, path: string): Kind => {
  const read = readPackage(folder);
  switch (read._tag) {
    case 'None':
      return { _tag: 'Plain' };
    case 'Unready':
      return read;
    case 'App': {
      const { id, name, icon, description, output } = read.app;
      return {
        _tag: 'App',
        app: {
          id,
          name,
          icon,
          description,
          output,
          buildsWith: howToBuild(read.app, path).said,
        },
      };
    }
  }
};

const isFolder = (path: string, entry: Dirent) =>
  entry.isSymbolicLink()
    ? Effect.tryPromise(() => stat(join(path, entry.name))).pipe(
        Effect.map((there) => there.isDirectory()),
        Effect.orElseSucceed(() => false),
      )
    : Effect.succeed(entry.isDirectory());

const why = (path: string, cause: unknown) =>
  cause instanceof Error && 'code' in cause && cause.code === 'ENOENT'
    ? `${path} is not there any more.`
    : `Connect may not read ${path}.`;

export const listFolders = (asked: string | null, searchPath: string) =>
  Effect.gen(function* () {
    const home = homedir();
    const path = resolve(asked ?? home);
    const entries = yield* Effect.tryPromise({
      try: () => readdir(path, { withFileTypes: true }),
      catch: (cause) => new FolderUnreadable({ message: why(path, cause) }),
    });
    const folders = yield* Effect.filter(
      entries.filter(
        ({ name }) => !name.startsWith('.') && !LEFT_OUT.has(name),
      ),
      (entry) => isFolder(path, entry),
      { concurrency: 16 },
    );
    return {
      path,
      home,
      folders: folders
        .map(({ name }) => name)
        .toSorted((one, other) => one.localeCompare(other))
        .map((name) => ({
          name,
          path: join(path, name),
          kind: kindOf(join(path, name), searchPath),
        })),
    };
  });
