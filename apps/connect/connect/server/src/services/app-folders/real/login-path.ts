import { execFile } from 'node:child_process';
import { userInfo } from 'node:os';
import { delimiter, dirname } from 'node:path';
import { Effect } from 'effect';

const PATIENCE = 5_000;
const SHELL = '/bin/sh';

const pathIn = (env: string) =>
  env
    .split('\n')
    .findLast((line) => line.startsWith('PATH='))
    ?.slice('PATH='.length);

const askShell = Effect.callback<string | undefined>((resume) => {
  const shell = execFile(
    userInfo().shell ?? SHELL,
    ['-ilc', '/usr/bin/env'],
    { timeout: PATIENCE, killSignal: 'SIGKILL' },
    (_, said) => resume(Effect.succeed(pathIn(said))),
  );
  shell.stdin?.end();
  return Effect.sync(() => shell.kill('SIGKILL'));
});

export const loginPath = Effect.map(askShell, (path) =>
  [dirname(process.execPath), path ?? process.env['PATH'] ?? ''].join(
    delimiter,
  ),
);
