import { mkdirSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname } from 'node:path';
import { Duration, Effect, Semaphore } from 'effect';
import type { Runner as Kind } from '@kestack/connect-protocol/heartbeat';
import { type PluginRunner, StartFailed } from '../contract/index.js';
import { dockerRunner } from './docker/runner.js';
import { processRunner } from './process/runner.js';

const RUNNERS: Record<Kind, (cloud: string) => PluginRunner> = {
  process: processRunner,
  docker: dockerRunner,
};

const GONE = Duration.seconds(30);

const folders = () => {
  const folderLocks = new Map<string, Semaphore.Semaphore>();
  return (data: string) => {
    const found = folderLocks.get(data);
    if (found !== undefined) return found;
    const made = Semaphore.makeUnsafe(1);
    folderLocks.set(data, made);
    return made;
  };
};

const ownFolder =
  (folderOf: (data: string) => Semaphore.Semaphore) =>
  (start: { readonly id: string; readonly data: string }) =>
    Semaphore.takeScoped(folderOf(start.data), 1).pipe(
      Effect.timeoutOrElse({
        duration: GONE,
        orElse: () =>
          Effect.fail(
            new StartFailed({ why: `The ${start.id} before it did not stop` }),
          ),
      }),
    );

const oneAtATime = (
  runner: PluginRunner,
  folderOf: (data: string) => Semaphore.Semaphore,
): PluginRunner => ({
  available: runner.available,
  checks: runner.checks,
  start: (start) =>
    Effect.gen(function* () {
      yield* ownFolder(folderOf)(start);
      yield* Effect.try({
        try: () => {
          mkdirSync(start.data, { recursive: true, mode: 0o700 });
          mkdirSync(dirname(start.log), { recursive: true, mode: 0o700 });
        },
        catch: (cause) =>
          new StartFailed({
            why: `Could not make ${start.data}: ${cause instanceof Error ? cause.message : String(cause)}`,
          }),
      });
      return yield* runner.start(start);
    }),
});

export const runnersOf = (cloud: string) => {
  const folderOf = folders();
  return (kind: Kind): PluginRunner =>
    oneAtATime(RUNNERS[kind](cloud), folderOf);
};

export const freePort = Effect.callback<number, StartFailed>((resume) => {
  const probe = createServer();
  probe.once('error', (error) =>
    resume(
      Effect.fail(new StartFailed({ why: `No free port: ${error.message}` })),
    ),
  );
  probe.listen(0, '127.0.0.1', () => {
    const address = probe.address();
    const port = typeof address === 'object' && address ? address.port : 0;
    probe.close(() => resume(Effect.succeed(port)));
  });
});
