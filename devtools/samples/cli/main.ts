import { NodeRuntime, NodeServices } from '@effect/platform-node';
import { Effect } from 'effect';
import { Command } from 'effect/cli';
import manifest from '../package.json' with { type: 'json' };
import { todos } from './commands.ts';

NodeRuntime.runMain(
  Command.run(todos, { version: manifest.version }).pipe(
    Effect.provide(NodeServices.layer),
  ),
);
