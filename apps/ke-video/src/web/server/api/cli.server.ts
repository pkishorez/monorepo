import { type ChildProcess, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/*
 * The one door to the CLI: `node bin/ke-video.mjs <command> [flags] --json
 * -- [operands]`. Operands go after `--`, so a Video id that starts with
 * `-` is read as an id, not as flags. A
 * command either answers its JSON on stdout, or exits 1 with one plain line
 * on stderr, which is what the user is shown.
 */

const BIN = fileURLToPath(
  new URL('../../../../bin/ke-video.mjs', import.meta.url),
);

export type Answer =
  | { readonly ok: true; readonly json: unknown }
  | { readonly ok: false; readonly error: string };

/** One CLI call: its command, the values it is about, and its flags. */
export interface Call {
  readonly command: string;
  readonly operands?: ReadonlyArray<string>;
  readonly flags?: ReadonlyArray<string>;
}

const spawnCli = ({ command, operands = [], flags = [] }: Call): ChildProcess =>
  spawn(
    process.execPath,
    [BIN, command, ...flags, '--json', '--', ...operands],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.env,
    },
  );

/** The last line the CLI wrote on stderr, or what became of it. */
const lastLine = (text: string, code: number | null) =>
  text.trim().split('\n').at(-1)?.trim() ||
  `ke-video exited with ${code ?? 'a signal'}`;

/** Runs one command to its end. */
export const run = (call: Call): Promise<Answer> =>
  new Promise((resolve) => {
    const child = spawnCli(call);
    let stdout = '';
    let stderr = '';
    child.stdout?.setEncoding('utf8').on('data', (chunk) => (stdout += chunk));
    child.stderr?.setEncoding('utf8').on('data', (chunk) => (stderr += chunk));
    child.once('error', (error) =>
      resolve({ ok: false, error: `Could not run ke-video: ${error.message}` }),
    );
    child.once('close', (code) => {
      if (code !== 0)
        return resolve({ ok: false, error: lastLine(stderr, code) });
      try {
        resolve({ ok: true, json: JSON.parse(stdout) });
      } catch {
        resolve({
          ok: false,
          error: `ke-video ${call.command} printed no JSON`,
        });
      }
    });
  });

/** Starts a command that keeps printing, as `logs <id> -f`; the caller kills it. */
export const follow = (call: Call): ChildProcess => spawnCli(call);
