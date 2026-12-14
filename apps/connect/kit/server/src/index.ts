import { hasProgram } from './checks.js';
import { server } from './server.js';
import type { PluginServer } from './server.js';
import { Kit } from './services.js';
import { test } from './test.js';

export const serve = (plugin: PluginServer): void => {
  import('./node/serve.js').then(
    (node) => node.serve(plugin),
    (cause: unknown) => {
      console.error(`Plugin ${plugin.definition.name} cannot start:`, cause);
      process.exit(1);
    },
  );
};

export const Plugin = { server, test, hasProgram, ...Kit } as const;

export {
  Apps,
  AppsAway,
  Caller,
  FileFailed,
  Files,
  KeyMissing,
  Models,
  PluginCannotRun,
  Status,
  Tables,
} from './services.js';
export type {
  AppsAt,
  AppsService,
  FilesService,
  ModelsService,
  StatusService,
  TablesService,
} from './services.js';
export type { Check } from './checks.js';
export type {
  ModelChoice,
  Provider,
} from '@kestack/connect-plugin-contract/shared';
export type { Handler, Handlers, KitServices, PluginServer } from './server.js';
export type { Tested } from './test.js';
