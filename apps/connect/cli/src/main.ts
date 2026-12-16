import { readFileSync } from 'node:fs';
import { hostname } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { CLI_CONTRACTS } from '@kestack/connect-cloud-contract/update';
import { READY } from './launcher/index.mjs';
import { run, type Wiring } from './commands/index.js';
import { type ComputerFolders, hostName } from './folders/index.js';
import { layer as agentsLayer } from './services/agents/real/index.js';
import { layer as buildLayer } from './services/build/real/index.js';
import { layer as chatsLayer } from './services/chats/real/index.js';
import { layer as cloudflaredLayer } from './services/cloudflared/real/index.js';
import { layer as computerLayer } from './services/computer/real/index.js';
import { layer as doorLayer } from './services/door/real/index.js';
import { layer as downloadsLayer } from './services/downloads/real/index.js';
import { layer as heartbeatLayer } from './services/heartbeat/real/index.js';
import { layer as liveLayer } from './services/live/real/index.js';
import { layer as hubLayer } from './services/hub/real/index.js';
import { layer as locksLayer } from './services/locks/real/index.js';
import { layer as releasesLayer } from './services/releases/real/index.js';
import { layer as runnerLayer } from './services/runner/real/index.js';
import { layer as secretsLayer } from './services/secrets/real/index.js';
import { forwarded } from './server/index.js';
import { layerOver as serverOver } from './services/server/real/index.js';
import { layer as signInLayer } from './services/sign-in/real/index.js';
import { layer as storeLayer } from './services/store/real/index.js';
import { layer as targetLayer } from './services/target/real/index.js';

const { version, defaults } = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
) as Pick<Wiring, 'version' | 'defaults'>;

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
    heartbeatLayer({ cloud, version, contracts: CLI_CONTRACTS }),
    hubLayer({ cloud, version }),
  ).pipe(Layer.provideMerge(signIn));
};

const agentLayer = (own: ComputerFolders, cloud: string) =>
  Layer.mergeAll(
    agentsLayer({ antigravityHome: join(own.home, 'antigravity') }),
    chatsLayer({ plugins: own.plugins }),
    doorLayer,
    targetLayer({ cloud }),
    liveLayer,
  ).pipe(
    Layer.provideMerge(secretsLayer({ db: join(own.home, 'secrets.db') })),
  );

const runningLayer = (own: ComputerFolders, cloud: string) => {
  const downloads = downloadsLayer(own.downloads).pipe(
    Layer.provideMerge(locksLayer),
  );
  const agents = agentLayer(own, cloud);
  return Layer.mergeAll(
    serverOver(forwarded).pipe(Layer.provide(agents)),
    agents,
    cloudflaredLayer,
    runnerLayer(cloud, join(own.cache, 'packages')),
    releasesLayer({ packages: join(own.cache, 'packages'), cloud }),
    computerLayer,
  ).pipe(Layer.provideMerge(downloads));
};

const wiring: Wiring = {
  version,
  ready: Effect.sync(() => process.send?.(READY, () => process.disconnect?.())),
  defaults,
  store: ownStore,
  account: accountLayer,
  running: runningLayer,
  build: buildLayer,
  releases: (packages) => releasesLayer({ packages }),
};

export const main = () => run(wiring);
