import { Effect, Layer } from 'effect';
import type { Context } from 'effect';
import { HttpEffect } from 'effect/http';
import {
  fakeDeviceSigning,
  fakeGuard,
  signIn,
} from '@kestack/auth-toolkit/fake';
import { Downloads, Folder, Processes } from '@kestack/cli-platform';
import { cliPlatform, processes } from '@kestack/cli-platform/fake';
import {
  cloudLayer as launcherCloudLayer,
  connectProcess,
  LAUNCHER_VERSION,
  runLauncher,
} from '@kestack/connect';
import {
  catalogLayer,
  cloudHandler,
  connectTable,
  memoryBucket,
  releasesLayer,
} from '@kestack/connect-cloud';
import { PROVIDED_TO_APPS } from '@kestack/connect-contracts/compatibility';
import { localTunnelLayer, runServer } from '@kestack/connect-server';
import { relayForwardingLayer } from '@kestack/connect-server/fake';
import { FakeWorld } from '@kestack/kabuki/fake';
import {
  Net,
  net,
  netHttpServerLayer,
  netServices,
} from '@kestack/rpc-toolkit/rpc/fake';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { scenes } from './actor-app/scenes/index.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { connectServerLayer } from './services/connect-server/real/index.ts';

const CLOUD = 'http://cloud.test';

const COMPUTERS = {
  'ada-macbook': {
    name: 'Ada-MacBook',
    launcher: '10.0.0.2',
    address: '10.0.0.3',
  },
  'ada-mini': { name: 'Ada-Mini', launcher: '10.0.0.4', address: '10.0.0.5' },
} as const;

type Machine = keyof typeof COMPUTERS;

const RELEASES = {
  connect: [
    {
      version: '1.0.0',
      path: '/releases/connect/1.0.0/connect-server.mjs',
      sha256: 'c'.repeat(64),
      needsLauncher: LAUNCHER_VERSION,
      provides: PROVIDED_TO_APPS,
    },
  ],
  launcher: { version: LAUNCHER_VERSION },
} as const;

const computer = ({ name, address }: (typeof COMPUTERS)[Machine]) => [
  ...cliPlatform,
  signIn(),
  processes({ host: address, gives: netServices, programs: {} }),
  connectProcess({
    gives: [...netServices, Folder, Downloads, Processes],
    run: ({ env }) =>
      Effect.gen(function* () {
        const machine = yield* Effect.context<
          | Folder
          | Downloads
          | Processes
          | Context.Service.Identifier<(typeof netServices)[number]>
        >();
        return yield* runServer({
          name,
          launcher: {
            url: env['LAUNCHER_URL'] ?? '',
            key: env['LAUNCHER_KEY'] ?? '',
          },
          tunnel: (local) => localTunnelLayer(local),
          computer: () =>
            Layer.provideMerge(
              relayForwardingLayer,
              Layer.succeedContext(machine),
            ),
        });
      }).pipe(Effect.provide(netHttpServerLayer(address))),
  }),
];

export const world = FakeWorld.make([net, signIn()], {
  machines: {
    'ada-macbook': computer(COMPUTERS['ada-macbook']),
    'ada-mini': computer(COMPUTERS['ada-mini']),
  },
  scenes,
});

const fakeCloudLayer = Layer.effectDiscard(
  Effect.flatMap(Net, ({ serve }) =>
    serve(
      new URL(CLOUD).hostname,
      HttpEffect.fromWebHandler(
        cloudHandler(
          fakeGuard.rpc(),
          Layer.mergeAll(
            Memory.bind(connectTable).layer,
            releasesLayer(Effect.succeed(RELEASES), CLOUD),
            catalogLayer(memoryBucket({}), CLOUD),
          ),
        ),
      ),
    ),
  ),
);

const launcherOn = (machine: Machine) =>
  Layer.effectDiscard(
    Effect.forkScoped(
      Effect.scoped(
        runLauncher(
          { name: 'local', cloud: CLOUD, auth: 'https://auth.test' },
          { check: 3_600_000, again: 500, restart: 500 },
        ),
      ).pipe(
        Effect.provide([
          launcherCloudLayer(CLOUD).pipe(Layer.provide(fakeDeviceSigning)),
          netHttpServerLayer(COMPUTERS[machine].launcher),
        ]),
      ),
    ),
  ).pipe(Layer.provide(world.machine(machine)));

export const worldLayer = Layer.mergeAll(
  cloudLayer(CLOUD),
  connectServerLayer,
  fakeCloudLayer,
  launcherOn('ada-macbook'),
  launcherOn('ada-mini'),
).pipe(Layer.provideMerge(world.layer));
