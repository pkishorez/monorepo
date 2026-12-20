import { realpath, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';

import { Effect, Layer } from 'effect';

import { FolderRefused } from '../../../../rpc/contract/index.js';
import { Repositories } from '../contract/index.js';
import { foldersIn, nameOf } from './folders.js';
import { isTop, located, shortened, worktreesOf } from './git.js';
import { packagesOf } from './packages.js';

const refuse = (message: string) => Effect.fail(new FolderRefused({ message }));

const directory = (path: string) =>
  Effect.gen(function* () {
    const given =
      path === '~' || path.startsWith('~/')
        ? join(homedir(), path.slice(1))
        : path;
    if (!isAbsolute(given)) return yield* refuse(`${path} is not a full path.`);
    const real = yield* Effect.promise(() => realpath(given).catch(() => null));
    if (real === null) return yield* refuse(`${path} is not there.`);
    const folder = yield* Effect.promise(() => stat(real));
    return folder.isDirectory()
      ? real
      : yield* refuse(`${path} is not a folder.`);
  });

const inFolder =
  <A>(read: (folder: string) => Promise<A>) =>
  (path: string) =>
    Effect.flatMap(directory(path), (folder) =>
      Effect.promise(() => read(folder)),
    );

export const repositoriesLayer = Layer.succeed(Repositories)({
  where: (folder) => Effect.promise(() => located(folder)),
  folders: inFolder(foldersIn),
  repository: (path) =>
    Effect.gen(function* () {
      const folder = yield* directory(path);
      if (!(yield* Effect.promise(() => isTop(folder))))
        return yield* refuse(
          `${shortened(folder)} is not the top folder of a git repository.`,
        );
      return {
        folder,
        path: shortened(folder),
        name: yield* Effect.promise(() => nameOf(folder)),
        worktrees: (yield* Effect.promise(() => worktreesOf(folder))).length,
      };
    }),
  worktrees: inFolder(worktreesOf),
  packages: inFolder(packagesOf),
});
