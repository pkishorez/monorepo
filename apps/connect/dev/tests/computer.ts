import { join } from 'node:path';
import { Effect, Exit, Layer, Scope, SubscriptionRef } from 'effect';
import { Runtime } from '@kestack/kabuki';
import { Cli, type Input } from '../../cli/src/actor-cli/index.ts';
import {
  computerFolders,
  createFolders,
  type Where,
} from '../../cli/src/folders/index.ts';
import { agents } from '../../cli/src/services/agents/fake/index.ts';
import { layer as chatsLayer } from '../../cli/src/services/chats/real/index.ts';
import { Cloudflared } from '../../cli/src/services/cloudflared/contract/index.ts';
import { layer as computerLayer } from '../../cli/src/services/computer/real/index.ts';
import { Control } from '../../cli/src/services/control/contract/index.ts';
import { hold } from '../../cli/src/services/control/real/index.ts';
import { layer as doorLayer } from '../../cli/src/services/door/real/index.ts';
import { layer as heartbeatLayer } from '../../cli/src/services/heartbeat/real/index.ts';
import { Live } from '../../cli/src/services/live/contract/index.ts';
import { make as makeLive } from '../../cli/src/services/live/real/index.ts';
import { layer as locksLayer } from '../../cli/src/services/locks/real/index.ts';
import { cliBuild } from '../../cli/src/services/releases/real/folder.ts';
import {
  layer as releasesLayer,
  type ReleasesOptions,
} from '../../cli/src/services/releases/real/index.ts';
import { layer as runnerLayer } from '../../cli/src/services/runner/real/index.ts';
import { layer as secretsLayer } from '../../cli/src/services/secrets/real/index.ts';
import { layerAnswering as serverLayer } from '../../cli/src/services/server/real/index.ts';
import { layer as signInLayer } from '../../cli/src/services/sign-in/real/index.ts';
import { layer as storeLayer } from '../../cli/src/services/store/real/index.ts';
import { layer as targetLayer } from '../../cli/src/services/target/real/index.ts';

export type { Where };

export const CLI_VERSION = '0.0.6';

export interface ComputerOptions {
  readonly name: string;
  readonly cloud: string;
  readonly where: Where;
  readonly packages: string;
  readonly port: number;
  readonly tunnel: (port: number) => string;
  readonly fetch: typeof globalThis.fetch;
  readonly build?: ReleasesOptions['build'];
  readonly heartbeatEvery?: number;
}

export interface RunningComputer {
  readonly plugins: string;
  readonly home: string;
  readonly stop: () => Promise<void>;
}

export const startComputer = async (
  options: ComputerOptions,
): Promise<RunningComputer> => {
  const { name, cloud, port } = options;
  const own = computerFolders(name, options.where);
  createFolders([own.home, own.cache, own.sockets.folder]);
  const store = storeLayer({
    db: own.db,
    backups: own.backups,
    version: CLI_VERSION,
    host: 'e2e',
    shortHost: 'e2e',
  });
  const signIn = signInLayer({ cloud, version: CLI_VERSION }).pipe(
    Layer.provideMerge(store),
  );
  const scripted = Layer.unwrap(
    Effect.map(SubscriptionRef.make(agents.initial), agents.layer),
  );
  const live = Effect.runSync(makeLive);
  const scope = Effect.runSync(Scope.make());
  const held = await Effect.runPromise(
    Scope.provide(
      hold(own.sockets.control, name).pipe(Effect.provide(locksLayer)),
      scope,
    ),
  );
  if (held._tag !== 'Held') throw new Error(`${name} is already running here`);
  const agentLayer = Layer.mergeAll(
    scripted,
    chatsLayer({ plugins: own.plugins }),
    doorLayer,
    targetLayer({ cloud }),
    Layer.succeed(Live, live),
  ).pipe(
    Layer.provideMerge(secretsLayer({ db: join(own.home, 'secrets.db') })),
  );
  const layer = Layer.mergeAll(
    heartbeatLayer({ cloud, version: CLI_VERSION }),
    serverLayer.pipe(Layer.provide(agentLayer)),
    agentLayer,
    runnerLayer(cloud, options.packages),
    computerLayer,
    releasesLayer({
      packages: options.packages,
      cloud,
      fetch: options.fetch,
      ...(options.build === undefined ? {} : { build: options.build }),
    }),
    Layer.succeed(Control, held.control),
    Layer.succeed(
      Cloudflared,
      Cloudflared.of({
        open: (opened) =>
          Effect.sync(() => ({
            url: options.tunnel(opened),
            closed: Effect.never,
          })),
        reachable: () => Effect.succeed(true),
      }),
    ),
  ).pipe(Layer.provideMerge(signIn), Layer.orDie);
  const input: Input = {
    connection: {
      name,
      computerName: `E2E ${name}`,
      cloud,
      version: CLI_VERSION,
      kind: 'mac',
    },
    settings: {
      heartbeatEvery: options.heartbeatEvery ?? 300_000,
      firstRetryAfter: 100,
      releasesEvery: 300,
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
      changes: running.changes,
    }),
  );
  return {
    plugins: own.plugins,
    home: own.home,
    stop: () => Effect.runPromise(Scope.close(scope, Exit.void)),
  };
};

export const buildFolder = (folder: string) =>
  Effect.runPromise(cliBuild(folder));
