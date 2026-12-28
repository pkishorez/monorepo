import { execFile } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import { InstanceRefused } from '../../../rpc/workbench/contract/index.js';

const git = (
  folder: string,
  args: ReadonlyArray<string>,
  env: Readonly<Record<string, string>> = {},
) =>
  Effect.callback<string, InstanceRefused>((resume, signal) => {
    execFile(
      'git',
      ['-C', folder, ...args],
      { signal, env: { ...process.env, ...env } },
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

export const treeOf = (worktree: string) =>
  Effect.gen(function* () {
    const own = join(
      yield* Effect.acquireRelease(
        Effect.sync(() => mkdtempSync(join(tmpdir(), 'devtools-tree-'))),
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
    return yield* git(worktree, ['write-tree'], env);
  }).pipe(Effect.scoped);
