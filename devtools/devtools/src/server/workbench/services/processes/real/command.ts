import { closeSync, openSync } from 'node:fs';
import { Effect } from 'effect';
import { spawnKept } from '../../../../shared/index.js';
import { ProcessFailed } from '../contract/index.js';
import type { CommandAsked } from '../contract/index.js';

const DEVTOOLS_OWN =
  /^(NODE_ENV|NODE_OPTIONS|TSX_TSCONFIG_PATH|DEVTOOLS_PORT|KABUKI_DEVTOOLS_.*|npm_.*)$/;

const envForPrograms = () =>
  Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !DEVTOOLS_OWN.test(name)),
  );

export const runCommand = ({ command, folder, env, log }: CommandAsked) =>
  Effect.callback<number, ProcessFailed>((resume) => {
    const output = openSync(log, 'a');
    const { kept, end } = spawnKept(command, {
      cwd: folder,
      output: [output, output],
      env: { ...envForPrograms(), ...env },
    });
    closeSync(output);
    const ended = new Promise<void>((resolve) => {
      kept.once('exit', (code) => {
        resolve();
        resume(Effect.succeed(code ?? 1));
      });
      kept.once('error', ({ message }) => {
        resolve();
        resume(Effect.fail(new ProcessFailed({ message })));
      });
    });
    return Effect.promise(() => {
      end();
      return ended;
    });
  });
