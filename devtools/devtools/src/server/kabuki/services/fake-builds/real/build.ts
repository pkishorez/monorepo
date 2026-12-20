import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { access, mkdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { stripVTControlCharacters } from 'node:util';

import { Effect, Queue, Stream } from 'effect';

import { BuildRefused, type BuildEvent } from '../contract/index.js';
import { SCRIPT } from './find.js';

const WITHIN = '5 minutes';
const LINES_OF_A_FAILURE = 40;

const refused = (message: string) => new BuildRefused({ message });

const environment = () => {
  const { NODE_OPTIONS: _, ...kept } = process.env;
  return { ...kept, NO_COLOR: '1' };
};

const stop = (child: ChildProcess) =>
  Effect.callback<void>((resume) => {
    if (child.exitCode !== null || child.signalCode !== null)
      return resume(Effect.void);
    child.once('exit', () => resume(Effect.void));
    try {
      process.kill(-child.pid!, 'SIGTERM');
    } catch {
      resume(Effect.void);
    }
  }).pipe(Effect.timeoutOption('3 seconds'), Effect.asVoid);

const run = (
  folder: string,
  args: ReadonlyArray<string>,
  tell: (line: string) => void,
) =>
  Effect.gen(function* () {
    const last: Array<string> = [];
    const child = yield* Effect.acquireRelease(
      Effect.sync(() =>
        spawn(process.execPath, ['--run', SCRIPT, '--', ...args], {
          cwd: folder,
          env: environment(),
          detached: true,
          stdio: ['ignore', 'pipe', 'pipe'],
        }),
      ),
      stop,
    );
    for (const input of [child.stdout, child.stderr])
      createInterface({ input }).on('line', (text) => {
        const line = stripVTControlCharacters(text).trimEnd();
        if (line === '') return;
        last.push(line);
        if (last.length > LINES_OF_A_FAILURE) last.shift();
        tell(line);
      });
    yield* Effect.callback<void, BuildRefused>((resume) => {
      child.once('error', ({ message }) =>
        resume(Effect.fail(refused(`The build did not start: ${message}`))),
      );
      child.once('close', (code) =>
        resume(
          code === 0
            ? Effect.void
            : Effect.fail(refused(`The build failed.\n${last.join('\n')}`)),
        ),
      );
    });
  }).pipe(Effect.scoped);

const swap = async (fresh: string, into: string) => {
  const old = `${into}.${crypto.randomUUID()}`;
  await rename(into, old).catch(() => undefined);
  await rename(fresh, into);
  await rm(old, { recursive: true, force: true });
};

export const build = ({
  folder,
  base,
  into,
}: {
  readonly folder: string;
  readonly base: string;
  readonly into: string;
}): Stream.Stream<BuildEvent, BuildRefused> =>
  Stream.callback((queue) =>
    Effect.gen(function* () {
      const files = `${into}.${crypto.randomUUID()}`;
      yield* Effect.promise(() => mkdir(files, { recursive: true }));
      yield* run(
        folder,
        ['--base', base, '--outDir', files, '--emptyOutDir'],
        (line) => Queue.offerUnsafe(queue, { _tag: 'Output', line }),
      ).pipe(
        Effect.andThen(
          Effect.tryPromise({
            try: () => access(join(files, 'index.html')),
            catch: () =>
              refused(
                `The build wrote no index.html. ${SCRIPT} must take Vite’s --base and --outDir.`,
              ),
          }),
        ),
        Effect.timeoutOrElse({
          duration: WITHIN,
          orElse: () =>
            Effect.fail(refused(`The build took longer than ${WITHIN}.`)),
        }),
        Effect.onError(() =>
          Effect.promise(() => rm(files, { recursive: true, force: true })),
        ),
      );
      yield* Effect.promise(() => swap(files, into));
      Queue.offerUnsafe(queue, { _tag: 'Built', files: into });
      Queue.endUnsafe(queue);
    }).pipe(Effect.catch((error) => Queue.fail(queue, error))),
  );
