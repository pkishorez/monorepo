import { Context, Effect, Layer, Schema, SubscriptionRef } from 'effect';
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
import * as todos from '@kestack/connect-app-todos';
import {
  catalogLayer,
  cloudHandler,
  connectTable,
  memoryBucket,
  packApp,
  releasesLayer,
} from '@kestack/connect-cloud';
import type { AppsBucket } from '@kestack/connect-cloud';
import { PROVIDED_TO_APPS } from '@kestack/connect-contracts/compatibility';
import { runAppServer } from '@kestack/connect-sdk/server';
import { localTunnelLayer, runServer } from '@kestack/connect-server';
import { relayForwardingLayer } from '@kestack/connect-server/fake';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import {
  Net,
  net,
  netHttpServerLayer,
  netServices,
} from '@kestack/rpc-toolkit/rpc/fake';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { scenes } from './actor-app/scenes/index.ts';
import {
  drawnInPage,
  inPageAppFramesLayer,
} from './services/app-frames/in-page/index.tsx';
import { cloudLayer } from './services/cloud/real/index.ts';
import { connectServerLayer } from './services/connect-server/real/index.ts';
import { haptics } from './services/haptics/fake/index.ts';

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

class PublishedApps extends Context.Service<PublishedApps, AppsBucket>()(
  'World/PublishedApps',
) {}

const Published = Schema.Struct({ todos: Schema.Array(Schema.String) });

const packedTodos = (versions: ReadonlyArray<string>) =>
  Effect.map(
    Effect.forEach(versions, (version) =>
      packApp({
        manifest: { ...todos.manifest, version },
        files: {
          'server.mjs': `Todos ${version}, run in the page`,
          'ui.mjs': `Todos ${version}, drawn in the page`,
        },
      }),
    ),
    (packed) => memoryBucket(Object.assign({}, ...packed)),
  );

const published = Fake.make({
  name: 'published',
  state: Published,
  initial: { todos: [todos.manifest.version] },
  controls: {
    PublishTodos: Fake.control(
      Published,
      Schema.Struct({
        version: Schema.String.annotate({ examples: ['9.0.0'] }),
      }).annotate({
        description: 'Publishes the same Todos again, as a newer version.',
      }),
      ({ version }, state) =>
        SubscriptionRef.update(state, ({ todos }) => ({
          todos: [...todos, version],
        })),
    ),
  },
  layer: (state) => {
    const bucketNow = () =>
      Effect.runPromise(
        Effect.flatMap(SubscriptionRef.get(state), ({ todos }) =>
          packedTodos(todos),
        ),
      );
    return Layer.succeed(PublishedApps)({
      list: (options) => bucketNow().then((bucket) => bucket.list(options)),
      get: (key) => bucketNow().then((bucket) => bucket.get(key)),
    });
  },
});

const computer = ({ name, address }: (typeof COMPUTERS)[Machine]) => [
  ...cliPlatform,
  signIn(),
  processes({
    host: address,
    gives: netServices,
    programs: {
      todos: ({ env }) =>
        Effect.flatMap(Effect.context<Net>(), (onNet) =>
          runAppServer(todos.server, {
            connect: {
              url: env['CONNECT_URL'] ?? '',
              pass: env['APP_PASS'] ?? '',
            },
            listen: (port) =>
              netHttpServerLayer(address, port).pipe(
                Layer.provide(Layer.succeedContext(onNet)),
              ),
            bindTable: (table) => Memory.bind(table),
          }),
        ),
    },
  }),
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

export const world = FakeWorld.make([net, signIn(), haptics, published], {
  machines: {
    'ada-macbook': computer(COMPUTERS['ada-macbook']),
    'ada-mini': computer(COMPUTERS['ada-mini']),
  },
  scenes,
});

const fakeCloudLayer = Layer.effectDiscard(
  Effect.gen(function* () {
    const { serve } = yield* Net;
    const bucket = yield* PublishedApps;
    yield* serve(
      new URL(CLOUD).hostname,
      HttpEffect.fromWebHandler(
        cloudHandler(
          fakeGuard.rpc(),
          Layer.mergeAll(
            Memory.bind(connectTable).layer,
            releasesLayer(Effect.succeed(RELEASES), CLOUD),
            catalogLayer(bucket, CLOUD),
          ),
        ),
      ),
    );
  }),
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
  inPageAppFramesLayer({ [todos.manifest.id]: drawnInPage(todos.ui) }),
  fakeCloudLayer,
  launcherOn('ada-macbook'),
  launcherOn('ada-mini'),
).pipe(Layer.provideMerge(world.layer));
