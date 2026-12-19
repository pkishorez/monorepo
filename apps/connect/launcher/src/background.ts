import { Duration, Effect, References } from 'effect';
import { SingleInstanceFailed } from '@kestack/cli-platform';
import type { Environment } from './environment.ts';
import { listening } from './listening.ts';
import { running } from './running.ts';
import { computerLayer } from './services/computer/real/index.ts';
import { connectProcessLayer } from './services/connect-process/real/index.ts';

const pace = {
  check: Duration.toMillis('1 hour'),
  again: Duration.toMillis('1 minute'),
  restart: Duration.toMillis('5 seconds'),
};

export const background = (environment: Environment) =>
  Effect.scoped(running(environment, pace)).pipe(
    Effect.catchTag('AlreadyRunning', () =>
      Effect.fail(
        new SingleInstanceFailed({
          message: 'Connect is already running on this computer.',
        }),
      ),
    ),
    Effect.provide([computerLayer, connectProcessLayer, listening]),
    Effect.provideService(References.MinimumLogLevel, 'Info'),
  );
