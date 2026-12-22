import { Layer } from 'effect';
import { workbenchTools } from './mcp/workbench/real/index.js';
import { workbenchRpcs } from './rpc/workbench/real/index.js';
import { addressesLayer } from './services/addresses/real/index.js';
import { buildsLayer } from './services/builds/real/index.js';
import { foldersLayer } from './services/folders/real/index.js';
import { instancesLayer } from './services/instances/real/index.js';
import { processesLayer } from './services/processes/real/index.js';
import { projectsLayer } from './services/projects/real/index.js';
import { readerLayer } from './services/reader/real/index.js';
import { secretsLayer } from './services/secrets/real/index.js';
import { worktreesLayer } from './services/worktrees/real/index.js';

export const workbenchRoutes = ({
  dataFolder,
  conditions,
}: WorkbenchRoutesOptions) =>
  Layer.mergeAll(workbenchTools, workbenchRpcs).pipe(
    Layer.provide(instancesLayer),
    Layer.provide(
      Layer.mergeAll(
        addressesLayer,
        buildsLayer,
        foldersLayer,
        processesLayer,
        projectsLayer({ dataFolder }),
        readerLayer({ conditions }),
        secretsLayer({ dataFolder }),
      ),
    ),
    Layer.provide(worktreesLayer),
  );

export interface WorkbenchRoutesOptions {
  readonly dataFolder: string;
  readonly conditions: ReadonlyArray<string>;
}
