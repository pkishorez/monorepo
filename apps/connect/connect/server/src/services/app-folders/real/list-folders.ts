import { readdir } from 'node:fs/promises';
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
    return {
      path,
      home,
      folders: entries
        .filter(
          (entry) =>
            entry.isDirectory() &&
            !entry.name.startsWith('.') &&
            !LEFT_OUT.has(entry.name),
        )
        .map(({ name }) => name)
        .toSorted((one, other) => one.localeCompare(other))
        .map((name) => ({
          name,
          path: join(path, name),
          kind: kindOf(join(path, name), searchPath),
        })),
    };
  });
