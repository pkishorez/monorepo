import type { Dirent } from 'node:fs';
import { readdir, realpath, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { Effect } from 'effect';
import { howToBuild, readPackage } from '../../shared/index.ts';
import { FolderUnreadable } from '../contract/index.ts';
import type { FolderList } from '../contract/index.ts';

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

const linkedFolder = async (link: string) =>
  (await stat(link)).isDirectory() ? await realpath(link) : null;

const folderAt = (path: string, entry: Dirent) => {
  const at = join(path, entry.name);
  return entry.isSymbolicLink()
    ? Effect.orElseSucceed(
        Effect.tryPromise(() => linkedFolder(at)),
        () => null,
      )
    : Effect.succeed(entry.isDirectory() ? at : null);
};

const why = (path: string, cause: unknown) =>
  cause instanceof Error && 'code' in cause && cause.code === 'ENOENT'
    ? `${path} is not there any more.`
    : `Connect may not read ${path}.`;

export const listFolders = (
  asked: string | null,
  {
    searchPath,
    hidden,
  }: { readonly searchPath: string; readonly hidden: boolean },
) =>
  Effect.gen(function* () {
    const reading = <A>(path: string, read: () => Promise<A>) =>
      Effect.tryPromise({
        try: read,
        catch: (cause) => new FolderUnreadable({ message: why(path, cause) }),
      });
    const home = yield* reading(homedir(), () => realpath(homedir()));
    const wanted = resolve(asked ?? home);
    const path = yield* reading(wanted, () => realpath(wanted));
    const entries = yield* reading(path, () =>
      readdir(path, { withFileTypes: true }),
    );
    const folders = yield* Effect.forEach(
      entries.filter(
        ({ name }) => (hidden || !name.startsWith('.')) && !LEFT_OUT.has(name),
      ),
      (entry) =>
        Effect.map(folderAt(path, entry), (at) =>
          at === null ? [] : [{ name: entry.name, path: at }],
        ),
      { concurrency: 16 },
    );
    return {
      path,
      home,
      folders: folders
        .flat()
        .filter(
          (one, at, all) =>
            all.findIndex(({ path }) => path === one.path) === at,
        )
        .toSorted((one, other) => one.name.localeCompare(other.name))
        .map((one) => ({ ...one, kind: kindOf(one.path, searchPath) })),
    };
  });
