import { folderAt as opfsFolderAt, keepFolders } from '@kestack/opfs-files';
import { Context, Effect } from 'effect';
import type { Keeper } from './kept/index.js';

export interface FilesAt extends Keeper {
  readonly directory: Effect.Effect<FileSystemDirectoryHandle | null>;
}

export interface FilesService {
  readonly at: (computer: string) => FilesAt;
}

export class Files extends Context.Service<Files, FilesService>()(
  '@kestack/connect-plugin/Files',
) {}

export const folderAt = (
  path: ReadonlyArray<string>,
  create: boolean,
): Effect.Effect<FileSystemDirectoryHandle | null> =>
  Effect.promise(() => opfsFolderAt(path, create));

export const keepIn = (
  path: ReadonlyArray<string>,
  keep: ReadonlyArray<string>,
): Effect.Effect<void> => Effect.promise(() => keepFolders(path, keep));

export const ROOT_FOLDER = 'connect-plugin';
