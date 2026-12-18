import { execFile } from 'node:child_process';
import { basename, join, relative, isAbsolute } from 'node:path';

import { Effect } from 'effect';

import {
  ProjectRefused,
  type Project,
  type Worktree,
} from '../../contracts/projects/index.js';

export const WORKTREES_FOLDER = join('.claude', 'worktrees');

const git = (at: string, args: ReadonlyArray<string>) =>
  Effect.callback<string, ProjectRefused>((resume) => {
    execFile('git', ['-C', at, ...args], (error, stdout, stderr) =>
      resume(
        error === null
          ? Effect.succeed(stdout)
          : Effect.fail(
              new ProjectRefused({
                message: stderr.trim() || error.message,
              }),
            ),
      ),
    );
  });

const lines = (text: string) => text.split('\n').filter((line) => line !== '');

const isWithin = (folder: string, path: string) => {
  const from = relative(folder, path);
  return from !== '' && !from.startsWith('..') && !isAbsolute(from);
};

export const worktreesOf = (at: string) =>
  Effect.map(
    git(at, ['worktree', 'list', '--porcelain']),
    (text): ReadonlyArray<Worktree> => {
      const blocks = text
        .split('\n\n')
        .map(lines)
        .filter((one) => one.length);
      const main = blocks[0]?.[0]?.slice('worktree '.length) ?? at;
      return blocks.map((block, index) => {
        const path = block[0]!.slice('worktree '.length);
        const ref = block.find((line) => line.startsWith('branch '));
        return {
          path,
          branch:
            ref === undefined ? null : ref.slice('branch refs/heads/'.length),
          main: index === 0,
          removable: isWithin(join(main, WORKTREES_FOLDER), path),
        };
      });
    },
  );

export const projectAt = (path: string) =>
  Effect.gen(function* () {
    yield* git(path, ['rev-parse', '--show-toplevel']).pipe(
      Effect.mapError(
        () =>
          new ProjectRefused({
            message: `${path} is not in a git repository.`,
          }),
      ),
    );
    const [main] = yield* worktreesOf(path);
    const root = main?.path ?? path;
    return { path: root, name: basename(root) } satisfies Project;
  });

export const branchesOf = (path: string) =>
  Effect.gen(function* () {
    const out = new Set(
      (yield* worktreesOf(path)).flatMap(({ branch }) =>
        branch === null ? [] : [branch],
      ),
    );
    const local = lines(
      yield* git(path, [
        'for-each-ref',
        '--format=%(refname:short)',
        'refs/heads',
      ]),
    );
    const remote = lines(
      yield* git(path, [
        'for-each-ref',
        '--format=%(refname:lstrip=3)',
        'refs/remotes',
      ]),
    ).filter((name) => name !== 'HEAD');
    return [...new Set([...local, ...remote])]
      .filter((name) => !out.has(name))
      .sort();
  });

const folderFor = (branch: string) => branch.replaceAll('/', '-');

export const addWorktree = (path: string, branch: string) =>
  Effect.gen(function* () {
    const { path: main } = yield* projectAt(path);
    const folder = join(main, WORKTREES_FOLDER, folderFor(branch));
    yield* git(main, ['worktree', 'add', folder, branch]);
    const added = (yield* worktreesOf(main)).find((one) => one.path === folder);
    if (added === undefined)
      return yield* new ProjectRefused({
        message: `git made no worktree at ${folder}.`,
      });
    return added;
  });

export const removeWorktree = (path: string, worktree: string) =>
  Effect.gen(function* () {
    const found = (yield* worktreesOf(path)).find(
      (one) => one.path === worktree,
    );
    if (found === undefined || !found.removable)
      return yield* new ProjectRefused({
        message: `DevTools removes only the worktrees it made, in ${WORKTREES_FOLDER}.`,
      });
    yield* git(path, ['worktree', 'remove', worktree]);
  });
