import { readFileSync } from 'node:fs';
import { hostname } from 'node:os';
import { join } from 'node:path';
import { Layer } from 'effect';
import { run, type Wiring } from './commands/index.js';
import { type ComputerFolders, hostName } from './folders/index.js';
import { layer as buildLayer } from './services/build/real/index.js';
import { layer as cloudflaredLayer } from './services/cloudflared/real/index.js';
import { layer as computerLayer } from './services/computer/real/index.js';
import { layer as downloadsLayer } from './services/downloads/real/index.js';
import { layer as heartbeatLayer } from './services/heartbeat/real/index.js';
import { layer as hubLayer } from './services/hub/real/index.js';
import { layer as locksLayer } from './services/locks/real/index.js';
import { layer as releasesLayer } from './services/releases/real/index.js';
import { layer as runnerLayer } from './services/runner/real/index.js';
import { layer as serverLayer } from './services/server/real/index.js';
import { layer as signInLayer } from './services/sign-in/real/index.js';
import { layer as storeLayer } from './services/store/real/index.js';

const version = (
  JSON.parse(
    readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
  ) as { readonly version: string }
).version;

const ownStore = (own: ComputerFolders) =>
  storeLayer({
    db: own.db,
    backups: own.backups,
    version,
    host: hostname(),
    shortHost: hostName(),
  });

const accountLayer = (own: ComputerFolders, cloud: string) => {
  const signIn = signInLayer({ cloud, version }).pipe(
    Layer.provideMerge(ownStore(own)),
  );
  return Layer.mergeAll(
    heartbeatLayer({ cloud, version }),
    hubLayer({ cloud, version }),
  ).pipe(Layer.provideMerge(signIn));
};

const runningLayer = (own: ComputerFolders, cloud: string) => {
  const downloads = downloadsLayer(own.downloads).pipe(
    Layer.provideMerge(locksLayer),
  );
  return Layer.mergeAll(
    serverLayer,
    cloudflaredLayer,
    runnerLayer(cloud),
    releasesLayer({ packages: join(own.cache, 'packages'), cloud }),
    computerLayer,
  ).pipe(Layer.provideMerge(downloads));
};

const wiring: Wiring = {
  version,
  store: ownStore,
  account: accountLayer,
  running: runningLayer,
  build: buildLayer,
  releases: (packages) => releasesLayer({ packages }),
};

export const main = () => run(wiring);
