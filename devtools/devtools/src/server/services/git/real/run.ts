import { execFile } from 'node:child_process';

import { Effect } from 'effect';

import { ChangesRefused } from '../../../rpc/contract/index.js';

const MAX_OUTPUT = 256 * 1024 * 1024;

export const run = (
  folder: string,
  args: ReadonlyArray<string>,
  {
    ok = [0],
    input,
  }: { readonly ok?: ReadonlyArray<number>; readonly input?: string } = {},
) =>
  Effect.callback<string, ChangesRefused>((resume) => {
    const child = execFile(
      'git',
      ['-c', 'core.quotepath=off', ...args],
      {
        cwd: folder,
        encoding: 'utf8',
        maxBuffer: MAX_OUTPUT,
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C' },
      },
      (error, stdout, stderr) => {
        const code =
          error === null ? 0 : typeof error.code === 'number' ? error.code : -1;
        resume(
          ok.includes(code)
            ? Effect.succeed(stdout)
            : Effect.fail(
                new ChangesRefused({
                  message:
                    stderr.trim().split('\n')[0] ||
                    `git ${args[0] ?? ''} failed.`,
                }),
              ),
        );
      },
    );
    if (input !== undefined) child.stdin?.end(input);
  });
