import { NodeRuntime } from '@effect/platform-node';
import { Effect } from 'effect';
import { running } from './running.ts';
import { input, world } from './world.ts';

NodeRuntime.runMain(Effect.scoped(running(world.layer, input)));
