import { Layer } from 'effect';
import { Processes } from '../contract/index.js';
import { runCommand } from './command.js';
import { serveStaticSite } from './static-site.js';

export const processesLayer = Layer.succeed(Processes)({
  command: runCommand,
  staticSite: serveStaticSite,
});
