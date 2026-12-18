import { NodeRuntime } from '@effect/platform-node';
import { Effect } from 'effect';
import { running } from './running.ts';
import { world } from './world.ts';

NodeRuntime.runMain(Effect.scoped(running(world.layer)));
