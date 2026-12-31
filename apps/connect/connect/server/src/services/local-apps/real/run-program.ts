import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { createInterface } from 'node:readline';
import type { Readable } from 'node:stream';
import { stripVTControlCharacters } from 'node:util';
import { Cause, Effect, Queue, Stream } from 'effect';
import type { HowToBuild } from '../../shared/index.ts';
import { BuildFailed } from '../contract/index.ts';
import type { BuildSaid } from '../contract/index.ts';

const PASSED_ON = ['HOME', 'LANG', 'TMPDIR', 'USER', 'SHELL'];

const environment = (path: string) => ({
  ...Object.fromEntries(
    PASSED_ON.flatMap((name) => {
      const value = process.env[name];
      return value === undefined ? [] : [[name, value]];
    }),
  ),
  PATH: path,
  CI: '1',
  NO_COLOR: '1',
  npm_config_verify_deps_before_run: 'false',
  pnpm_config_verify_deps_before_run: 'false',
});

const endAll = ({ pid }: ChildProcess) => {
  if (pid === undefined) return;
  try {
    process.kill(-pid, 'SIGKILL');
  } catch {
    return;
  }
};

export const runProgram = (
  { program, args, said }: HowToBuild,
  { folder, path }: { readonly folder: string; readonly path: string },
): Stream.Stream<BuildSaid, BuildFailed> =>
  Stream.callback<BuildSaid, BuildFailed>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const child = spawn(program, args, {
          cwd: folder,
          env: environment(path),
          stdio: ['ignore', 'pipe', 'pipe'],
          detached: true,
        });
        const fail = (message: string) =>
          Queue.failCauseUnsafe(
            queue,
            Cause.fail(new BuildFailed({ message })),
          );
        const follow = (from: Readable) =>
          createInterface({ input: from }).on('line', (line) => {
            const plain = stripVTControlCharacters(line).trimEnd();
            if (plain !== '')
              Queue.offerUnsafe(queue, { _tag: 'Line', line: plain });
          });
        follow(child.stdout);
        follow(child.stderr);
        child.on('error', ({ message }) => fail(message));
        child.on('exit', () => endAll(child));
        child.on('close', (code, signal) => {
          if (code === 0) Queue.endUnsafe(queue);
          else fail(`${said} failed (${signal ?? code})`);
        });
        return child;
      }),
      (child) => Effect.sync(() => endAll(child)),
    ),
  );
