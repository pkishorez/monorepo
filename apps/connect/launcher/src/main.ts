import { fileURLToPath } from 'node:url';
import { NodeRuntime, NodeServices } from '@effect/platform-node';
import { Effect } from 'effect';
import { Command } from 'effect/cli';
import manifest from '../package.json' with { type: 'json' };
import { launcherCommand } from './commands/index.ts';

NodeRuntime.runMain(
  Command.run(launcherCommand(fileURLToPath(import.meta.url)), {
    version: manifest.version,
  }).pipe(Effect.provide(NodeServices.layer)),
);
