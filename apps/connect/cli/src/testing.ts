import { join } from 'node:path';
import { Effect, Exit, Layer, Scope, Stream, SubscriptionRef } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { Runtime } from '@kestack/kabuki';
import { CLI_CONTRACTS } from '@kestack/connect-cloud-contract/update';
import { Cli, type Input } from './actor-cli/index.js';
import {
  type ComputerFolders,
  computerFolders,
  createFolders,
  type Where,
} from './folders/index.js';
import { forwarded } from './server/index.js';
import { agents } from './services/agents/fake/index.js';
import { layer as chatsLayer } from './services/chats/real/index.js';
import { Cloudflared } from './services/cloudflared/contract/index.js';
import { layer as computerLayer } from './services/computer/real/index.js';
import { Control } from './services/control/contract/index.js';
import { hold } from './services/control/real/index.js';
import { layer as doorLayer } from './services/door/real/index.js';
import { layer as heartbeatLayer } from './services/heartbeat/real/index.js';
import { Live } from './services/live/contract/index.js';
import { make as makeLive } from './services/live/real/index.js';
import { layer as locksLayer } from './services/locks/real/index.js';
import type { ReleaseUnavailable } from './services/releases/contract/index.js';
import {
  cliBuild,
  layer as releasesLayer,
} from './services/releases/real/index.js';
import { layer as runnerLayer } from './services/runner/real/index.js';
import { layer as secretsLayer } from './services/secrets/real/index.js';
import { layerOver as serverOver } from './services/server/real/index.js';
import { layer as signInLayer } from './services/sign-in/real/index.js';
import { layer as storeLayer } from './services/store/real/index.js';
import { layer as targetLayer } from './services/target/real/index.js';

export type { ComputerFolders, Where };

export const CLI_VERSION = '0.0.6';

export interface ComputerOptions {
  readonly name: string;
  readonly cloud: string;
  readonly where: Where;
  readonly packages: string;
  readonly port: number;
  readonly tunnel: (port: number) => string;
  readonly fetch: typeof globalThis.fetch;
  readonly build?: (
    folder: string,
  ) => Effect.Effect<string, ReleaseUnavailable>;
  readonly heartbeatEvery?: number;
  readonly releasesEvery?: number;
  readonly version?: string;
  readonly contracts?: Readonly<Record<string, number>>;
}

export interface RunningComputer {
  readonly folders: ComputerFolders;
  readonly plugins: string;
  readonly home: string;
  readonly signedIn: () => boolean;
  readonly stoppedFor: () => string | null;
  readonly stop: () => Promise<void>;
}

const quickTunnel = (tunnel: ComputerOptions['tunnel']) =>
  Layer.succeed(
    Cloudflared,
    Cloudflared.of({
      open: (port) =>
        Effect.sync(() => ({ url: tunnel(port), closed: Effect.never })),
      reachable: () => Effect.succeed(true),
    }),
  );

const scriptedAgents = Layer.unwrap(
  Effect.map(SubscriptionRef.make(agents.initial), agents.layer),
);

export const startComputer = async (
  options: ComputerOptions,
): Promise<RunningComputer> => {
  const { name, cloud, port, fetch } = options;
  const version = options.version ?? CLI_VERSION;
  const own = computerFolders(name, options.where);
  createFolders([own.home, own.cache, own.sockets.folder]);
  const signIn = signInLayer({ cloud, version }).pipe(
    Layer.provideMerge(
      storeLayer({
        db: own.db,
        backups: own.backups,
        version,
        host: 'testing',
        shortHost: 'testing',
      }),
    ),
  );
  const live = Effect.runSync(makeLive);
  const scope = Effect.runSync(Scope.make());
  const held = await Effect.runPromise(
    Scope.provide(
      hold(own.sockets.control, name).pipe(Effect.provide(locksLayer)),
      scope,
    ),
  );
  if (held._tag !== 'Held') {
    await Effect.runPromise(Scope.close(scope, Exit.void));
    throw new Error(`${name} is already running here`);
  }
  const agentLayer = Layer.mergeAll(
    scriptedAgents,
    chatsLayer({ plugins: own.plugins }),
    doorLayer,
    targetLayer({ cloud, fetch }),
    Layer.succeed(Live, live),
  ).pipe(
    Layer.provideMerge(secretsLayer({ db: join(own.home, 'secrets.db') })),
  );
  const layer = Layer.mergeAll(
    heartbeatLayer({
      cloud,
      version,
      contracts: options.contracts ?? CLI_CONTRACTS,
    }),
    serverOver(forwarded).pipe(Layer.provide(agentLayer)),
    agentLayer,
    runnerLayer(cloud, options.packages),
    computerLayer,
    releasesLayer({
      packages: options.packages,
      cloud,
      fetch,
      ...(options.build === undefined ? {} : { build: options.build }),
    }),
    Layer.succeed(Control, held.control),
    quickTunnel(options.tunnel),
  ).pipe(
    Layer.provideMerge(signIn),
    Layer.provideMerge(Layer.succeed(FetchHttpClient.Fetch, fetch)),
    Layer.orDie,
  );
  const input: Input = {
    connection: {
      name,
      computerName: `Testing ${name}`,
      cloud,
      version,
      kind: 'mac',
    },
    settings: {
      heartbeatEvery: options.heartbeatEvery ?? 300_000,
      firstRetryAfter: 100,
      releasesEvery: options.releasesEvery ?? 300,
      tunnel: { port, reachEvery: 60_000, rotateKeyEvery: 60 * 60_000 },
      home: own.home,
      computerSocket: own.sockets.computer,
    },
  };
  const running = await Effect.runPromise(
    Scope.provide(Runtime.scoped(Cli, { input, layer }), scope),
  );
  await Effect.runPromise(
    live.reach({
      chats: () => {
        const root = running.root;
        return root._tag === 'SignedIn' ? root.children.chats : undefined;
      },
      cli: () => {
        const root = running.root;
        return root._tag === 'SignedIn'
          ? { plugins: root.children.plugins, send: root.send }
          : undefined;
      },
      changes: Stream.unwrap(Effect.map(running.changes, Stream.fromQueue)),
    }),
  );
  return {
    folders: own,
    plugins: own.plugins,
    home: own.home,
    signedIn: () => running.root._tag === 'SignedIn',
    stoppedFor: () => {
      const root = running.root;
      return root._tag === 'Stopped' ? root.state.why._tag : null;
    },
    stop: () => Effect.runPromise(Scope.close(scope, Exit.void)),
  };
};

export const buildFolder = (folder: string) =>
  Effect.runPromise(cliBuild(folder));
