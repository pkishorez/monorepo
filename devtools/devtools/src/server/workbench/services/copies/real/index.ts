import { execFile } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, sep } from 'node:path';
import { Effect, Layer } from 'effect';
import { InstanceRefused } from '../../../rpc/workbench/contract/index.js';
import { Copies } from '../contract/index.js';

const DEVTOOLS = {
  GIT_AUTHOR_NAME: 'DevTools',
  GIT_AUTHOR_EMAIL: 'devtools@localhost',
  GIT_COMMITTER_NAME: 'DevTools',
  GIT_COMMITTER_EMAIL: 'devtools@localhost',
};

const git = (
  folder: string,
  args: ReadonlyArray<string>,
  env: Readonly<Record<string, string>> = {},
) =>
  Effect.callback<string, InstanceRefused>((resume, signal) => {
    execFile(
      'git',
      ['-C', folder, ...args],
      {
        signal,
        maxBuffer: 64 * 1024 * 1024,
        env: { ...process.env, ...DEVTOOLS, ...env },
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

const commitEverything = (worktree: string) =>
  Effect.gen(function* () {
    const own = join(
      yield* Effect.acquireRelease(
        Effect.sync(() => mkdtempSync(join(tmpdir(), 'devtools-copy-'))),
        (folder) =>
          Effect.sync(() => rmSync(folder, { recursive: true, force: true })),
      ),
      'index',
    );
    const index = yield* git(worktree, [
      'rev-parse',
      '--path-format=absolute',
      '--git-path',
      'index',
    ]);
    yield* Effect.sync(() => {
      if (existsSync(index)) copyFileSync(index, own);
    });
    const env = { GIT_INDEX_FILE: own };
    yield* git(worktree, ['add', '--all'], env);
    const tree = yield* git(worktree, ['write-tree'], env);
    return yield* git(worktree, [
      'commit-tree',
      tree,
      '-p',
      'HEAD',
      '-m',
      'What the Scenarios run',
    ]);
  }).pipe(Effect.scoped);

export const copiesLayer = ({
  dataFolder,
}: {
  readonly dataFolder: string;
}) => {
  const root = join(dataFolder, 'scenarios');
  return Layer.succeed(Copies)({
    take: commitEverything,
    folderFor: ({ project, worktree }) =>
      join(root, project, `scenarios-${worktree}`),
    isCopy: (folder) =>
      existsSync(root) && folder.startsWith(`${realpathSync(root)}${sep}`),
    bring: ({ worktree, commit, folder }) =>
      Effect.gen(function* () {
        if (!existsSync(folder)) {
          yield* Effect.sync(() =>
            mkdirSync(dirname(folder), { recursive: true }),
          );
          yield* git(worktree, ['worktree', 'prune']);
          yield* git(worktree, ['worktree', 'add', '--detach', folder, commit]);
        }
        yield* git(folder, ['checkout', '--detach', '--force', commit]);
        yield* git(folder, ['clean', '-d', '--force', '--quiet']);
      }),
  });
};
