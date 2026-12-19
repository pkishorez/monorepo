import { NodeRuntime } from '@effect/platform-node';
import { Duration, Effect } from 'effect';
import { listening } from './listening.ts';
import { running } from './running.ts';
import { world } from './world.ts';

const pace = {
  check: Duration.toMillis('1 hour'),
  again: Duration.toMillis('5 seconds'),
  restart: Duration.toMillis('5 seconds'),
};

NodeRuntime.runMain(
  Effect.scoped(
    running(
      {
        name: 'local',
        cloud: 'https://connect.test',
        auth: 'https://auth.test',
      },
      pace,
    ),
  ).pipe(Effect.provide([world.layer, listening])),
);
