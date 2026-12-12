import { mkdirSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname } from 'node:path';
import { Duration, Effect } from 'effect';
import type { Runner as Kind } from '@kestack/connect-protocol/heartbeat';
import {
  type PluginRunner,
  type Running,
  StartFailed,
} from '../contract/index.js';
import { dockerRunner } from './docker/runner.js';
import { processRunner } from './process/runner.js';

const RUNNERS: Record<Kind, (cloud: string) => PluginRunner> = {
  process: processRunner,
  docker: dockerRunner,
};

const GONE = Duration.seconds(30);

const running = new Map<string, Running>();

const previousGone = (data: string) =>
  Effect.suspend(() => {
    const previous = running.get(data);
    return previous === undefined
      ? Effect.succeed(true)
      : previous.exited.pipe(
          Effect.as(true),
          Effect.timeoutOrElse({
            duration: GONE,
            orElse: () => Effect.succeed(false),
          }),
        );
  });

const oneAtATime = (runner: PluginRunner): PluginRunner => ({
  available: runner.available,
  checks: runner.checks,
  start: (start) =>
    Effect.gen(function* () {
      if (!(yield* previousGone(start.data)))
        return yield* new StartFailed({
          why: `The ${start.id} before it did not stop`,
        });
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
      const started = yield* runner.start(start);
      running.set(start.data, started);
      yield* Effect.forkDetach(
        started.exited.pipe(
          Effect.andThen(
            Effect.sync(() => {
              if (running.get(start.data) === started)
                running.delete(start.data);
            }),
          ),
        ),
      );
      return started;
    }),
});

export const runnerOf =
  (cloud: string) =>
  (kind: Kind): PluginRunner =>
    oneAtATime(RUNNERS[kind](cloud));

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
