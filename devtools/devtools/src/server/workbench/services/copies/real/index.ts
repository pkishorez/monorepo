import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, realpathSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';
import { Effect, Layer } from 'effect';
import { InstanceRefused } from '../../../rpc/workbench/contract/index.js';
import { Worktrees } from '../../worktrees/contract/index.js';
import { Copies } from '../contract/index.js';

const DEVTOOLS = {
  GIT_AUTHOR_NAME: 'DevTools',
  GIT_AUTHOR_EMAIL: 'devtools@localhost',
  GIT_COMMITTER_NAME: 'DevTools',
  GIT_COMMITTER_EMAIL: 'devtools@localhost',
};

const git = (folder: string, args: ReadonlyArray<string>) =>
  Effect.callback<string, InstanceRefused>((resume, signal) => {
    execFile(
      'git',
      ['-C', folder, ...args],
      {
        signal,
        maxBuffer: 64 * 1024 * 1024,
        env: { ...process.env, ...DEVTOOLS },
      },
      (error, out, err) =>
        resume(
          error === null
            ? Effect.succeed(out.trim())
            : Effect.fail(
                new InstanceRefused({
                  message: `git ${args[0]} failed: ${err.trim() || error.message}`,
                }),
              ),
        ),
    );
  });

export const copiesLayer = ({
  dataFolder,
}: {
  readonly dataFolder: string;
}) => {
  const root = join(dataFolder, 'scenarios');
  return Layer.effect(Copies)(
    Effect.map(Worktrees, ({ tree }) => ({
      take: (worktree) =>
        Effect.flatMap(tree(worktree), (now) =>
          git(worktree, [
            'commit-tree',
            now,
            '-p',
            'HEAD',
            '-m',
            'What the Scenarios run',
          ]),
        ),
      folderFor: ({ project, worktree }) =>
        join(root, project, `scenarios-${worktree}`),
      isCopy: (folder) =>
        existsSync(root) && folder.startsWith(`${realpathSync(root)}${sep}`),
      isSame: ({ worktree, commit, folder }) =>
        Effect.gen(function* () {
          const wanted = yield* git(worktree, [
            'rev-parse',
            `${commit}^{tree}`,
          ]);
          return existsSync(folder) && (yield* tree(folder)) === wanted;
        }),
      bring: ({ worktree, commit, folder }) =>
        Effect.gen(function* () {
          if (!existsSync(folder)) {
            yield* Effect.sync(() =>
              mkdirSync(dirname(folder), { recursive: true }),
            );
            yield* git(worktree, ['worktree', 'prune']);
            yield* git(worktree, [
              'worktree',
              'add',
              '--detach',
              folder,
              commit,
            ]);
          }
          yield* git(folder, ['checkout', '--detach', '--force', commit]);
          yield* git(folder, ['clean', '-d', '--force', '--quiet']);
        }),
    })),
  );
};
