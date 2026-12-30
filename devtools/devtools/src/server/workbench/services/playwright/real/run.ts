import { spawn } from 'node:child_process';
import { stripVTControlCharacters } from 'node:util';
import { Effect } from 'effect';
import { PlaywrightFailed } from '../contract/index.js';
import type { PageAt } from '../contract/index.js';
import { RUNNER } from './runner.js';

export interface RunAsked {
  readonly playwright: string;
  readonly at: PageAt;
  readonly code: string;
}

interface Told {
  readonly answer?: string;
  readonly problem?: string;
}

const failed = (message: string) =>
  Effect.fail(
    new PlaywrightFailed({ message: stripVTControlCharacters(message).trim() }),
  );

export const runApart = (asked: RunAsked) =>
  Effect.callback<string, PlaywrightFailed>((resume) => {
    const runner = spawn(
      process.execPath,
      ['--input-type=module', '-e', RUNNER],
      { env: {}, stdio: ['ignore', 'ignore', 'ignore', 'ipc'] },
    );
    const end = (result: Effect.Effect<string, PlaywrightFailed>) => {
      runner.kill('SIGKILL');
      resume(result);
    };
    runner.once('message', ({ answer, problem }: Told) =>
      end(
        answer === undefined
          ? failed(problem ?? 'It failed.')
          : Effect.succeed(answer),
      ),
    );
    runner.once('error', ({ message }) => end(failed(message)));
    runner.once('exit', () => end(failed('The code ended its own process.')));
    runner.send(asked, () => undefined);
    return Effect.sync(() => runner.kill('SIGKILL'));
  });
