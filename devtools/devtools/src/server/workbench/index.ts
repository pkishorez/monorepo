import { Layer } from 'effect';
import { browserRoutes } from './http/browsers/real/index.js';
import { FLOWS_PATH } from './http/flows/contract/index.js';
import { flowRoutes } from './http/flows/real/index.js';
import { scenarioRoutes } from './http/scenarios/real/index.js';
import { flowsTools } from './mcp/flows/real/index.js';
import { workbenchTools } from './mcp/workbench/real/index.js';
import { workbenchRpcs } from './rpc/workbench/real/index.js';
import { addressesLayer } from './services/addresses/real/index.js';
import { browsersLayer } from './services/browsers/real/index.js';
import { buildsLayer } from './services/builds/real/index.js';
import { playwrightLayer } from './services/playwright/real/index.js';
import { videosLayer } from './services/videos/real/index.js';
import { flowPagesLayer } from './services/flow-pages/real/index.js';
import { flowSitesLayer } from './services/flow-sites/real/index.js';
import { foldersLayer } from './services/folders/real/index.js';
import { instancesLayer } from './services/instances/real/index.js';
import { playerLayer } from './services/player/real/index.js';
import { processesLayer } from './services/processes/real/index.js';
import { projectsLayer } from './services/projects/real/index.js';
import { readerLayer } from './services/reader/real/index.js';
import { scenariosLayer } from './services/scenarios/real/index.js';
import { secretsLayer } from './services/secrets/real/index.js';
import { stageLayer } from './services/stage/real/index.js';
import { wifiLayer } from './services/wifi/real/index.js';
import { worktreesLayer } from './services/worktrees/real/index.js';

export const workbenchRoutes = ({
  dataFolder,
  conditions,
  devtools,
  token,
  evaluate,
  wifiPort,
}: WorkbenchRoutesOptions) =>
  Layer.mergeAll(
    workbenchTools({ evaluate }),
    flowsTools({ devtools }),
    workbenchRpcs,
    browserRoutes,
    scenarioRoutes,
    flowRoutes,
  ).pipe(
    Layer.provide(scenariosLayer),
    Layer.provide(videosLayer({ token })),
    Layer.provide(flowPagesLayer({ token })),
    Layer.provide(
      wifiLayer({ port: wifiPort, dataFolder, routes: flowRoutes }),
    ),
    Layer.provide(flowSitesLayer({ path: FLOWS_PATH })),
    Layer.provide(stageLayer),
    Layer.provide(instancesLayer({ devtools, token })),
    Layer.provide(browsersLayer({ token })),
    Layer.provide(
      Layer.mergeAll(
        addressesLayer,
        buildsLayer,
        playwrightLayer,
        foldersLayer,
        playerLayer({ conditions }),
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
  readonly devtools: string;
  readonly token: string | null;
  readonly evaluate: boolean;
  readonly wifiPort: number;
}
