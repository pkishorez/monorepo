import { readFileSync } from 'node:fs';
import { hostname } from 'node:os';
import { Layer } from 'effect';
import {
  type Commands,
  list,
  plugin,
  remove,
  run,
  serve,
  stop,
  type Wiring,
} from './commands/index.js';
import { type ComputerFolders, hostName } from './folders/index.js';
import { layer as cloudLayer } from './services/cloud/real/index.js';
import { layer as cloudflaredLayer } from './services/cloudflared/real/index.js';
import { layer as computerLayer } from './services/computer/real/index.js';
import { layer as downloadsLayer } from './services/downloads/real/index.js';
import { layer as locksLayer } from './services/locks/real/index.js';
import { layer as pluginsLayer } from './services/plugins/real/index.js';
import { layer as registryLayer } from './services/registry/real/index.js';
import { layer as serverLayer } from './services/server/real/index.js';
import { layer as signInLayer } from './services/sign-in/real/index.js';
import { layer as storeLayer } from './services/store/real/index.js';

const version = (
  JSON.parse(
    readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
  ) as { readonly version: string }
).version;

const accountLayer = (own: ComputerFolders, cloud: string) => {
  const store = storeLayer({
    db: own.db,
    backups: own.backups,
    version,
    host: hostname(),
    shortHost: hostName(),
  });
  const signIn = signInLayer({ cloud, version }).pipe(
    Layer.provideMerge(store),
  );
  return cloudLayer({ cloud, version }).pipe(Layer.provideMerge(signIn));
};

const runningLayer = (own: ComputerFolders, cloud: string) => {
  const downloads = downloadsLayer(own.downloads).pipe(
    Layer.provideMerge(locksLayer),
  );
  const registry = registryLayer({
    folder: own.registry,
    cache: own.cache,
    cloud,
  });
  return Layer.mergeAll(
    serverLayer,
    cloudflaredLayer,
    pluginsLayer(own.cache),
    computerLayer,
  ).pipe(Layer.provideMerge(registry), Layer.provideMerge(downloads));
};

const wiring: Wiring = {
  version,
  account: accountLayer,
  running: runningLayer,
};

export const commands: Commands = {
  serve: serve(wiring),
  list,
  stop,
  remove: remove(wiring),
  plugin,
};

export const main = () => run(commands, version);
