import { spawn } from 'node:child_process';
import { closeSync, openSync } from 'node:fs';
import { Effect } from 'effect';
import { ProcessFailed } from '../contract/index.js';
import type { CommandAsked } from '../contract/index.js';
import { keeperProgram } from './keeper.js';

const DEVTOOLS_OWN =
  /^(NODE_ENV|NODE_OPTIONS|TSX_TSCONFIG_PATH|DEVTOOLS_PORT|KABUKI_DEVTOOLS_.*|npm_.*)$/;

const KEEPER = keeperProgram(5000);

const envForPrograms = () =>
  Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !DEVTOOLS_OWN.test(name)),
  );

export const runCommand = ({ command, folder, env, log }: CommandAsked) =>
  Effect.callback<number, ProcessFailed>((resume) => {
    const output = openSync(log, 'a');
    const keeper = spawn(process.execPath, ['-e', KEEPER, command], {
      cwd: folder,
      detached: true,
      stdio: ['pipe', output, output],
      env: { ...envForPrograms(), ...env },
    });
    closeSync(output);
    const ended = new Promise<void>((resolve) => {
      keeper.once('exit', (code) => {
        resolve();
        resume(Effect.succeed(code ?? 1));
      });
      keeper.once('error', ({ message }) => {
        resolve();
        resume(Effect.fail(new ProcessFailed({ message })));
      });
    });
    keeper.stdin?.on('error', () => undefined);
    return Effect.promise(() => {
      keeper.stdin?.end();
      return ended;
    });
  });
