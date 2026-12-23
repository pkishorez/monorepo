import { createServer } from 'node:http';
import { NodeHttpServer } from '@effect/platform-node';
import { Duration, Effect, References } from 'effect';
import { SingleInstanceFailed } from '@kestack/cli-platform';
import { runLauncher } from '../../../launcher/index.ts';
import { connectProcessLayer } from '../../../launcher/services/connect-process/real/index.ts';

const pace = {
  check: Duration.toMillis('1 hour'),
  again: Duration.toMillis('1 minute'),
  restart: Duration.toMillis('5 seconds'),
};

const listening = NodeHttpServer.layer(createServer, {
  host: '127.0.0.1',
  port: 0,
});

export const runLauncherOnNode = (
  given: Omit<Parameters<typeof runLauncher>[0], 'pace'>,
) =>
  Effect.scoped(runLauncher({ ...given, pace })).pipe(
    Effect.catchTag('AlreadyRunning', () =>
      Effect.fail(
        new SingleInstanceFailed({
          message: 'Connect is already running on this computer.',
        }),
      ),
    ),
    Effect.provide([connectProcessLayer, listening]),
    Effect.provideService(References.MinimumLogLevel, 'Info'),
  );
