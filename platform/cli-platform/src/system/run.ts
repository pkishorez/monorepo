import { execFile } from 'node:child_process';
import { Effect } from 'effect';

export interface Ran {
  readonly ok: boolean;
  readonly out: string;
  readonly why: string;
}

export const run = (command: string, args: ReadonlyArray<string>) =>
  Effect.callback<Ran>((resume, signal) => {
    execFile(command, [...args], { signal }, (error, out, err) => {
      const missing = error !== null && error.code === 'ENOENT';
      resume(
        Effect.succeed({
          ok: error === null,
          out,
          why: missing
            ? `this computer has no ${command}`
            : err.trim() || (error?.message ?? ''),
        }),
      );
    });
  });
