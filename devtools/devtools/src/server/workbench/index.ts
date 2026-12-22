import { Layer } from 'effect';
import { workbenchTools } from './mcp/workbench/real/index.js';
import { workbenchRpcs } from './rpc/workbench/real/index.js';
import { foldersLayer } from './services/folders/real/index.js';
import { projectsLayer } from './services/projects/real/index.js';
import { readerLayer } from './services/reader/real/index.js';
import { worktreesLayer } from './services/worktrees/real/index.js';

export const workbenchRoutes = ({
  dataFolder,
  conditions,
}: WorkbenchRoutesOptions) =>
  Layer.mergeAll(workbenchTools, workbenchRpcs).pipe(
    Layer.provide(
      Layer.mergeAll(
        projectsLayer({ dataFolder }),
        foldersLayer,
        readerLayer({ conditions }),
      ),
    ),
    Layer.provide(worktreesLayer),
  );

export interface WorkbenchRoutesOptions {
  readonly dataFolder: string;
  readonly conditions: ReadonlyArray<string>;
}
