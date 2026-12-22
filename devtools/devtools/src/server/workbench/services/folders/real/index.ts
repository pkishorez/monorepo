import { lstat, readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { Effect, Layer } from 'effect';
import { FolderUnreadable } from '../../../rpc/workbench/contract/index.js';
import type { Folder } from '../../../rpc/workbench/contract/index.js';
import { Worktrees } from '../../worktrees/contract/index.js';
import type { WorktreesCalls } from '../../worktrees/contract/index.js';
import { Folders } from '../contract/index.js';

const LEFT_OUT = new Set(['node_modules', 'dist']);

const PLAIN: Folder['kind'] = { _tag: 'Plain' };

const readGit = (path: string) =>
  Effect.promise(() =>
    lstat(join(path, '.git')).then(
      (git) => (git.isDirectory() ? 'main' : 'linked'),
      () => null,
    ),
  );

const readKind = (git: WorktreesCalls, path: string) =>
  Effect.gen(function* () {
    const checkout = yield* readGit(path);
    if (checkout === null) return PLAIN;
    if (checkout === 'linked') return { _tag: 'WorktreeFolder' as const };
    const repository = yield* git.list(path);
    const worktrees = repository.worktrees
      .filter(({ hasWorkbench }) => hasWorkbench)
      .map(({ name }) => name);
    return worktrees.length === 0
      ? { _tag: 'Repository' as const }
      : { _tag: 'WithWorkbench' as const, worktrees };
  }).pipe(Effect.orElseSucceed(() => PLAIN));

const foldersIn = (path: string) =>
  Effect.tryPromise({
    try: () => readdir(path, { withFileTypes: true }),
    catch: (cause) =>
      new FolderUnreadable({
        path,
        message:
          cause instanceof Error && 'code' in cause && cause.code === 'ENOENT'
            ? `${path} is not there any more.`
            : `DevTools may not read ${path}.`,
      }),
  }).pipe(
    Effect.map((entries) =>
      entries
        .filter(
          (entry) =>
            entry.isDirectory() &&
            !entry.name.startsWith('.') &&
            !LEFT_OUT.has(entry.name),
        )
        .map(({ name }) => name)
        .toSorted((one, other) => one.localeCompare(other)),
    ),
  );

export const foldersLayer = Layer.effect(Folders)(
  Effect.map(Worktrees, (git) => ({
    list: (asked) =>
      Effect.gen(function* () {
        const home = homedir();
        const path = resolve(asked ?? home);
        const parent = dirname(path);
        const names = yield* foldersIn(path);
        const folders = yield* Effect.forEach(
          names,
          (name) =>
            Effect.map(readKind(git, join(path, name)), (kind): Folder => ({
              name,
              path: join(path, name),
              kind,
            })),
          { concurrency: 8 },
        );
        return { path, home, parent: parent === path ? null : parent, folders };
      }),
  })),
);
