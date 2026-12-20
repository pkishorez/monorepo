import { NodeRuntime } from '@effect/platform-node';
import { Effect } from 'effect';
import { runServer } from './run-server.ts';
import { input, world } from './world.ts';

NodeRuntime.runMain(Effect.scoped(runServer(world.layer, input)));
