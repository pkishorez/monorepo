import { Context, Effect } from 'effect';
import type { IDBConnection } from '@kestack/std-toolkit/db/idb';

export interface FilesAt {
  readonly directory: Effect.Effect<FileSystemDirectoryHandle | null>;
  readonly database: IDBConnection | null;
}

export interface FilesService {
  readonly at: (computer: string) => FilesAt;
}

export class Files extends Context.Service<Files, FilesService>()(
  '@kestack/connect-plugin/Files',
) {}

type Storage = {
  readonly storage?: {
    readonly getDirectory?: () => Promise<FileSystemDirectoryHandle>;
  };
};

export const folderAt = (
  path: ReadonlyArray<string>,
  create: boolean,
): Effect.Effect<FileSystemDirectoryHandle | null> =>
  Effect.promise(async () => {
    const getDirectory = (globalThis.navigator as Storage | undefined)?.storage
      ?.getDirectory;
    if (getDirectory === undefined) return null;
    try {
      let folder = await getDirectory.call(
        (globalThis.navigator as Storage).storage,
      );
      for (const name of path)
        folder = await folder.getDirectoryHandle(name, { create });
      return folder;
    } catch {
      return null;
    }
  });

export const keepIn = (
  path: ReadonlyArray<string>,
  keep: ReadonlyArray<string>,
): Effect.Effect<void> =>
  Effect.flatMap(folderAt(path, false), (folder) =>
    folder === null
      ? Effect.void
      : Effect.promise(async () => {
          const kept = new Set(keep);
          const names: string[] = [];
          for await (const name of (
            folder as unknown as { keys: () => AsyncIterable<string> }
          ).keys())
            if (!kept.has(name)) names.push(name);
          for (const name of names)
            await folder
              .removeEntry(name, { recursive: true })
              .catch(() => undefined);
        }),
  );

export const ROOT_FOLDER = 'connect-plugin';
