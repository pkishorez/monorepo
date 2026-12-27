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
  runLauncher,
} from '@kestack/connect';
import * as todos from '@kestack/connect-app-todos';
import {
  cloudHandler,
  connectTable,
  memoryBucket,
  publish,
  servicesLayer,
  writeLatest,
} from '@kestack/connect-cloud-server';
import { cloudUiFakes, runCloudUi } from '@kestack/connect-cloud-ui';
import type { Bucket } from '@kestack/connect-cloud-server';
import { fakeDisk } from '@kestack/connect-sdk/fake';
import { runAppServer } from '@kestack/connect-sdk/server';
import { localTunnelLayer, runServer } from '@kestack/connect-server';
import { relayForwardingLayer } from '@kestack/connect-server/fake';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import { downloads } from '@kestack/plugin-downloads/fake';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import {
  Net,
  net,
  netHttpServerLayer,
  netServices,
} from '@kestack/rpc-toolkit/rpc/fake';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { scenes } from './actor-connect-ui/scenes/index.ts';
import {
  drawnInPage,
  drawNotes,
  inPageAppFramesLayer,
} from './services/app-frames/in-page/index.tsx';
import { overPortLayer } from './layer.ts';
import { back } from './services/back/fake/index.ts';
import { haptics } from './services/haptics/fake/index.ts';
import { screenEdges } from './services/screen-edges/fake/index.ts';

const CLOUD = 'http://cloud.test';

const ADA = {
  id: 'local_YWRhQGtlc3RhY2sudGVzdA',
  email: 'ada@kestack.test',
  name: 'Ada',
};

const SIGNED_IN = { accounts: [ADA], active: ADA.id, asking: null };

const COMPUTERS = {
  'ada-macbook': {
    name: 'Ada-MacBook',
    launcher: '10.0.0.2',
    address: '10.0.0.3',
  },
  'ada-mini': { name: 'Ada-Mini', launcher: '10.0.0.4', address: '10.0.0.5' },
} as const;

type Machine = keyof typeof COMPUTERS;

class PublishedReleases extends Context.Service<PublishedReleases, Bucket>()(
  'World/PublishedReleases',
) {}

const Published = Schema.Struct({
  connect: Schema.Int,
  todos: Schema.Int,
  notes: Schema.Int,
});

const notesManifest: typeof todos.manifest = {
  ...todos.manifest,
  id: 'notes',
  name: 'Notes',
  icon: 'notebook',
  description: 'Tries everything Connect offers an App',
};

const builtApp = (manifest: typeof todos.manifest, build: number) => ({
  ...manifest,
  server: `${manifest.name} ${build}, on a Computer`,
  ui: `${manifest.name} ${build}, in the page`,
});

const bucketWith = (now: typeof Published.Type) =>
  Effect.gen(function* () {
    const bucket = memoryBucket();
    const first = { connect: 1, todos: 1, notes: 1 };
    for (const { connect, todos: todosBuild, notes } of [first, now])
      yield* writeLatest(
        bucket,
        yield* publish(bucket, {
          connect: {
            number: todos.manifest.connect,
            launcher: 1,
            server: `Connect ${connect}, on a Computer`,
            ui: `Connect ${connect}, in the page`,
          },
          apps: [
            builtApp(todos.manifest, todosBuild),
            builtApp(notesManifest, notes),
          ],
        }),
      );
    return bucket;
  });

const publishes = (part: keyof typeof Published.Type, description: string) =>
  Fake.control(
    Published,
    Schema.Struct({}).annotate({ description }),
    (_, state) =>
      SubscriptionRef.update(state, (now) => ({
        ...now,
        [part]: now[part] + 1,
      })),
  );

const published = Fake.make({
  name: 'published',
  state: Published,
  initial: { connect: 1, todos: 1, notes: 1 },
  controls: {
    PublishConnect: publishes('connect', 'Publishes Connect, built again.'),
    PublishTodos: publishes('todos', 'Publishes Todos, built again.'),
    PublishNotes: publishes('notes', 'Publishes Notes, built again.'),
  },
  layer: (state) =>
    Layer.succeed(PublishedReleases)({
      get: (key) =>
        Effect.runPromise(
          Effect.flatMap(SubscriptionRef.get(state), bucketWith),
        ).then((bucket) => bucket.get(key)),
    }),
});

const runTodos =
  (address: string) =>
  ({ env }: { readonly env: Readonly<Record<string, string>> }) =>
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
        disk: fakeDisk(),
        bindTable: (table) => Memory.bind(table),
      }),
    );

const computer = (
  { address }: (typeof COMPUTERS)[Machine],
  signedIn = signIn(),
) => [
  ...cliPlatform,
  signedIn,
  processes({
    host: address,
    gives: netServices,
    programs: { todos: runTodos(address), notes: runTodos(address) },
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

export const world = FakeWorld.make(
  [
    net,
    signIn(),
    published,
    back,
    downloads,
    haptics,
    screenEdges,
    ...cloudUiFakes,
  ],
  {
    start: {
      signIn: SIGNED_IN,
    },
    machines: {
      'ada-macbook': computer(COMPUTERS['ada-macbook'], {
        ...signIn(),
        initial: SIGNED_IN,
      }),
      'ada-mini': computer(COMPUTERS['ada-mini']),
    },
    scenes,
  },
);

const fakeCloudLayer = Layer.effectDiscard(
  Effect.gen(function* () {
    const { serve } = yield* Net;
    const bucket = yield* PublishedReleases;
    yield* serve(
      new URL(CLOUD).hostname,
      HttpEffect.fromWebHandler(
        cloudHandler(
          fakeGuard.rpc(),
          servicesLayer({
            table: Memory.bind(connectTable).layer,
            bucket,
            production: null,
            site: CLOUD,
          }),
        ),
      ),
    );
  }),
);

const launcherOn = (machine: Machine) =>
  Layer.effectDiscard(
    Effect.forkScoped(
      Effect.scoped(
        runLauncher({
          environment: { name: 'local', cloud: CLOUD },
          name: COMPUTERS[machine].name,
          pace: { check: 3_600_000, again: 500, restart: 500 },
        }),
      ).pipe(
        Effect.provide([
          launcherCloudLayer(CLOUD).pipe(Layer.provide(fakeDeviceSigning)),
          netHttpServerLayer(COMPUTERS[machine].launcher),
        ]),
      ),
    ),
  ).pipe(Layer.provide(world.machine(machine)));

const inPageLayer = Layer.unwrap(
  Effect.gen(function* () {
    const { port1, port2 } = yield* Effect.acquireRelease(
      Effect.sync(() => new MessageChannel()),
      ({ port1, port2 }) =>
        Effect.sync(() => {
          port1.close();
          port2.close();
        }),
    );
    yield* Effect.forkScoped(runCloudUi(CLOUD, port1));
    return overPortLayer(port2).pipe(Layer.provideMerge(ReplicaMemory.layer()));
  }),
);

export const worldLayer = Layer.mergeAll(
  inPageLayer,
  inPageAppFramesLayer({
    [todos.manifest.id]: drawnInPage(todos.ui),
    [notesManifest.id]: drawNotes,
  }),
  fakeCloudLayer,
  launcherOn('ada-macbook'),
  launcherOn('ada-mini'),
).pipe(Layer.provideMerge(world.layer));
