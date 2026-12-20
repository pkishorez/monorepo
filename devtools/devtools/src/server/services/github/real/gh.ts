import { execFile } from 'node:child_process';

import { Effect } from 'effect';

import { ChangesRefused } from '../../../rpc/contract/index.js';

export type Gh = (
  args: ReadonlyArray<string>,
  token?: string,
  input?: string,
) => Effect.Effect<string, ChangesRefused>;

export const gh: Gh = (args, token, input) =>
  Effect.callback<string, ChangesRefused>((resume) => {
    const child = execFile(
      'gh',
      args,
      {
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
        env: {
          ...process.env,
          GH_PROMPT_DISABLED: '1',
          NO_COLOR: '1',
          ...(token === undefined ? {} : { GH_TOKEN: token }),
        },
      },
      (error, stdout, stderr) =>
        resume(
          error === null
            ? Effect.succeed(`${stdout}${stderr}`)
            : Effect.fail(
                new ChangesRefused({
                  message: stderr.trim().split('\n')[0] || 'gh failed.',
                }),
              ),
        ),
    );
    if (input !== undefined) child.stdin?.end(input);
  });
