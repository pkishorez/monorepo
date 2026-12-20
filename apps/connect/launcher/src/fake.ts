import { NodeRuntime } from '@effect/platform-node';
import { Duration, Effect } from 'effect';
import { listening } from './listening.ts';
import { runLauncher } from './run-launcher.ts';
import { world } from './world.ts';

const pace = {
  check: Duration.toMillis('1 hour'),
  again: Duration.toMillis('5 seconds'),
  restart: Duration.toMillis('5 seconds'),
};

NodeRuntime.runMain(
  Effect.scoped(
    runLauncher(
      {
        name: 'local',
        cloud: 'https://connect.test',
        auth: 'https://auth.test',
      },
      pace,
    ),
  ).pipe(Effect.provide([world.layer, listening])),
);
