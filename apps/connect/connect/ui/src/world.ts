import { Effect, Layer } from 'effect';
import { HttpEffect } from 'effect/http';
import {
  fakeDeviceSigning,
  fakeGuard,
  signIn,
} from '@kestack/auth-toolkit/fake';
import { cliPlatform } from '@kestack/cli-platform/fake';
import {
  cloudLayer as launcherCloudLayer,
  connectProcess,
  LAUNCHER_VERSION,
  runLauncher,
} from '@kestack/connect';
import {
  cloudHandler,
  connectTable,
  releasesLayer,
} from '@kestack/connect-cloud';
import { localTunnelLayer, runServer } from '@kestack/connect-server';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Net, net, netHttpServerLayer } from '@kestack/rpc-toolkit/rpc/fake';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { scenes } from './actor-app/scenes/index.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { connectServerLayer } from './services/connect-server/real/index.ts';

const CLOUD = 'http://cloud.test';
const LAUNCHER = '10.0.0.2';
const COMPUTER = '10.0.0.3';

const RELEASES = {
  connect: [
    {
      version: '1.0.0',
      path: '/releases/connect/1.0.0/connect-server.mjs',
      sha256: 'c'.repeat(64),
      needsLauncher: LAUNCHER_VERSION,
    },
  ],
  launcher: { version: LAUNCHER_VERSION },
} as const;

const connectServer = connectProcess(({ env }) =>
  runServer({
    name: 'Ada-MacBook',
    launcher: {
      url: env['LAUNCHER_URL'] ?? '',
      key: env['LAUNCHER_KEY'] ?? '',
    },
    tunnel: (local) => localTunnelLayer(local),
  }).pipe(Effect.provide(netHttpServerLayer(COMPUTER))),
);

export const world = FakeWorld.make(
  [...cliPlatform, net, connectServer, signIn()],
  { scenes },
);

const fakeCloudLayer = Layer.effectDiscard(
  Effect.flatMap(Net, ({ serve }) =>
    serve(
      new URL(CLOUD).hostname,
      HttpEffect.fromWebHandler(
        cloudHandler(
          fakeGuard.rpc(),
          Layer.merge(
            Memory.bind(connectTable).layer,
            releasesLayer(Effect.succeed(RELEASES), CLOUD),
          ),
        ),
      ),
    ),
  ),
);

const fakeLauncherLayer = Layer.effectDiscard(
  Effect.forkScoped(
    Effect.scoped(
      runLauncher(
        { name: 'local', cloud: CLOUD, auth: 'https://auth.test' },
        { check: 3_600_000, again: 500, restart: 500 },
      ),
    ).pipe(
      Effect.provide([
        launcherCloudLayer(CLOUD).pipe(Layer.provide(fakeDeviceSigning)),
        netHttpServerLayer(LAUNCHER),
      ]),
    ),
  ),
);

export const worldLayer = Layer.mergeAll(
  cloudLayer(CLOUD),
  connectServerLayer,
  fakeCloudLayer,
  fakeLauncherLayer,
).pipe(Layer.provideMerge(world.layer));
