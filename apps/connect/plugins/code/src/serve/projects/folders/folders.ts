import { Effect } from 'effect';
import type { Disk, DiskFailed } from '../../../edges/index.ts';
import {
  FolderExists,
  type FolderListing,
  FolderNotFound,
  FolderUnreadable,
  InvalidFolderName,
  OutsideHome,
} from '../../../plugin.ts';
import { expand, isInside, joinPath, nameOf, parentOf } from './paths.ts';

export const LIMIT = 100;

const MAX_BYTES = 255;

const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: 'base',
});

const whyNotName = (name: string): string | null => {
  if (name === '') return 'A folder needs a name.';
  if (name !== name.trim()) return 'A name cannot start or end with a space.';
  if (name === '.' || name === '..') return `${name} is not a folder name.`;
  if (name.includes('/')) return 'A name cannot hold /.';
  if (name.includes('\0')) return 'A name cannot hold a NUL character.';
  if (new TextEncoder().encode(name).byteLength > MAX_BYTES)
    return 'That name is too long.';
  return null;
};

const unreadable = (path: string, { kind }: DiskFailed) =>
  new FolderUnreadable({
    path,
    why:
      kind === 'denied'
        ? 'You may not read it.'
        : kind === 'slow'
          ? 'Reading it took too long.'
          : kind === 'missing'
            ? 'It is not there any more.'
            : 'It could not be read.',
  });

export const openFolders = (disk: Disk['Service']) => {
  const folderOf = (given: string) =>
    Effect.gen(function* () {
      const home = yield* disk.home;
      const path = expand(home, given);
      if (!isInside(home, path)) return yield* new OutsideHome({ path });
      const found = yield* disk.look(path);
      switch (found._tag) {
        case 'Folder':
          return isInside(home, found.path)
            ? found.path
            : yield* new OutsideHome({ path: found.path });
        case 'Denied':
          return yield* new FolderUnreadable({
            path,
            why: 'You may not read it.',
          });
        case 'Missing':
          return yield* new FolderNotFound({ path });
      }
    });

  const listing = (path: string, query: string) =>
    Effect.gen(function* () {
      const home = yield* disk.home;
      const hidden = query.startsWith('.');
      const needle = query.toLowerCase();
      const inside = yield* disk
        .folders(path)
        .pipe(Effect.mapError((failed) => unreadable(path, failed)));
      const folders = inside
        .filter(
          ({ name, path: real }) =>
            isInside(home, real) &&
            (hidden || !name.startsWith('.')) &&
            name.toLowerCase().includes(needle),
        )
        .map(({ name }) => ({ name, hidden: name.startsWith('.') }))
        .sort((a, b) => collator.compare(a.name, b.name));
      return {
        path,
        parent: path === home ? null : parentOf(path),
        folders: folders.slice(0, LIMIT),
        truncated: folders.length > LIMIT,
      } satisfies FolderListing;
    });

  return {
    open: (path: string) =>
      Effect.map(folderOf(path), (folder) => ({
        path: folder,
        name: nameOf(folder) || folder,
      })),
    list: (path: string, query = '') =>
      Effect.flatMap(folderOf(path), (folder) => listing(folder, query.trim())),
    create: (parent: string, name: string) =>
      Effect.gen(function* () {
        const why = whyNotName(name);
        if (why !== null) return yield* new InvalidFolderName({ name, why });
        const path = joinPath(yield* folderOf(parent), name);
        yield* disk
          .make(path)
          .pipe(
            Effect.mapError((failed) =>
              failed.kind === 'exists'
                ? new FolderExists({ path })
                : failed.kind === 'missing'
                  ? new FolderNotFound({ path: parentOf(path) })
                  : unreadable(parentOf(path), failed),
            ),
          );
        return yield* listing(path, '');
      }),
  };
};

export type Folders = ReturnType<typeof openFolders>;
