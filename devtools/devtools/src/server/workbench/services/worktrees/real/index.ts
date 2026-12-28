import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { Effect, Layer } from 'effect';
import { NotAProject } from '../../../rpc/workbench/contract/index.js';
import type { Worktree } from '../../../rpc/workbench/contract/index.js';
import { Worktrees } from '../contract/index.js';
import { treeOf } from './tree.js';

const gitWorktrees = (folder: string) =>
  Effect.callback<string, NotAProject>((resume, signal) => {
    execFile(
      'git',
      ['-C', folder, 'worktree', 'list', '--porcelain'],
      { signal },
      (error, out, err) =>
        resume(
          error === null
            ? Effect.succeed(out)
            : Effect.fail(
                new NotAProject({
                  path: folder,
                  message: err.includes('not a git repository')
                    ? `${folder} is not a git repository.`
                    : err.trim() || error.message,
                }),
              ),
        ),
    );
  });

const listed = (porcelain: string) =>
  porcelain
    .trim()
    .split('\n\n')
    .flatMap((block) => {
      const lines = block.split('\n');
      const after = (word: string) =>
        lines.find((line) => line.startsWith(word))?.slice(word.length);
      const path = after('worktree ');
      return path === undefined || lines.includes('bare')
        ? []
        : [{ path, branch: after('branch refs/heads/') }];
    });

const slug = (name: string) =>
  name
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-|-$/g, '');

const withIds = (found: ReturnType<typeof listed>): ReadonlyArray<Worktree> => {
  const taken = new Set<string>();
  return found.map(({ path, branch }) => {
    const name = branch ?? basename(path);
    const base = slug(name) || 'worktree';
    let id = base;
    for (let next = 2; taken.has(id); next++) id = `${base}-${next}`;
    taken.add(id);
    return {
      id,
      name,
      path,
      hasWorkbench: existsSync(join(path, 'workbench.ts')),
    };
  });
};

export const worktreesLayer = Layer.succeed(Worktrees)({
  tree: treeOf,
  list: (folder) =>
    Effect.flatMap(gitWorktrees(resolve(folder)), (out) => {
      const all = listed(out);
      const [main] = all;
      return main === undefined
        ? Effect.fail(
            new NotAProject({
              path: folder,
              message: `git lists no worktree in ${folder}.`,
            }),
          )
        : Effect.succeed({
            path: main.path,
            worktrees: withIds(all.filter(({ path }) => existsSync(path))),
          });
    }),
});
