import { Command } from 'effect/cli';
import { background } from './background/index.ts';
import { connect } from './connect/index.ts';
import { mcp } from './mcp/index.ts';
import { status } from './status/index.ts';
import { stop } from './stop/index.ts';

export const launcherCommand = (file: string) =>
  connect(file).pipe(Command.withSubcommands([status, stop, mcp, background]));
