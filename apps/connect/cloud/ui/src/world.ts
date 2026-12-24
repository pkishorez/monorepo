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
  cloudHandler,
  connectTable,
  memoryBucket,
  publishFiles,
  servicesLayer,
} from '@kestack/connect-cloud-server';
import type { Bucket } from '@kestack/connect-cloud-server';
import { PROVIDED_TO_APPS } from '@kestack/connect-contracts/compatibility';
import { fakeDisk } from '@kestack/connect-sdk/fake';
import { runAppServer } from '@kestack/connect-sdk/server';
import { localTunnelLayer, runServer } from '@kestack/connect-server';
import {
  VERSION as CONNECT_VERSION,
  relayForwardingLayer,
} from '@kestack/connect-server/fake';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import {
  Net,
  net,
  netHttpServerLayer,
  netServices,
} from '@kestack/rpc-toolkit/rpc/fake';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { scenes } from './actor-cloud-ui/scenes/index.ts';
import {
  drawnInPage,
  drawNotes,
  inPageAppFramesLayer,
} from './services/app-frames/in-page/index.tsx';
import { appCode } from './services/app-code/fake/index.ts';
import { appStorage } from './services/app-storage/fake/index.ts';
import { back } from './services/back/fake/index.ts';
import { cloudLayer } from './services/cloud/real/index.ts';
import { connectServerLayer } from './services/connect-server/real/index.ts';
import { downloads } from './services/downloads/fake/index.ts';
import { haptics } from './services/haptics/fake/index.ts';
import { newBuild } from './services/new-build/fake/index.ts';
import { screenEdges } from './services/screen-edges/fake/index.ts';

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

const builtConnect = (version: string) => ({
  version,
  needsLauncher: LAUNCHER_VERSION,
  provides: PROVIDED_TO_APPS,
  sha256: version.replaceAll('.', '').padStart(64, 'c'),
});

class PublishedReleases extends Context.Service<PublishedReleases, Bucket>()(
  'World/PublishedReleases',
) {}

const Published = Schema.Struct({
  connect: Schema.Array(Schema.String),
  todos: Schema.Array(Schema.String),
  notes: Schema.Array(Schema.String),
});

const notesManifest: typeof todos.manifest = {
  ...todos.manifest,
  id: 'notes',
  name: 'Notes',
  icon: 'notebook',
  description: 'Tries everything Connect offers an App',
};

const sha256 = (text: string) =>
  Effect.promise(async () =>
    Array.from(
      new Uint8Array(
        await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)),
      ),
      (byte) => byte.toString(16).padStart(2, '0'),
    ).join(''),
  );

const builtApp = (
  { id, name, icon, description, needs, ...rest }: typeof todos.manifest,
  versions: ReadonlyArray<string>,
) =>
  Effect.gen(function* () {
    const built = yield* Effect.forEach(versions, (version) =>
      Effect.gen(function* () {
        const server = `${name} ${version}, run in the page`;
        const ui = `${name} ${version}, drawn in the page`;
        const hashes = {
          'server.mjs': yield* sha256(server),
          'ui.mjs': yield* sha256(ui),
        };
        const manifest = JSON.stringify({
          ...rest,
          id,
          name,
          icon,
          description,
          needs,
          version,
          sha256: hashes,
        });
        return {
          release: {
            version,
            needs,
            sha256: { ...hashes, 'app.json': yield* sha256(manifest) },
          },
          files: {
            [`apps/${id}/${version}/app.json`]: manifest,
            [`apps/${id}/${version}/server.mjs`]: server,
            [`apps/${id}/${version}/ui.mjs`]: ui,
          },
        };
      }),
    );
    return {
      app: {
        id,
        name,
        icon,
        description,
        versions: built.map(({ release }) => release).reverse(),
      },
      files: Object.assign({}, ...built.map(({ files }) => files)),
    };
  });

const bucketWith = (now: typeof Published.Type) =>
  Effect.gen(function* () {
    const bucket = memoryBucket();
    const apps = [
      yield* builtApp(todos.manifest, now.todos),
      yield* builtApp(notesManifest, now.notes),
    ];
    yield* publishFiles(
      bucket,
      Object.assign({}, ...apps.map(({ files }) => files)),
      {
        connect: now.connect.map(builtConnect).reverse(),
        apps: apps.map(({ app }) => app),
      },
    );
    return bucket;
  });

const published = Fake.make({
  name: 'published',
  state: Published,
  initial: { connect: [CONNECT_VERSION], todos: ['0.0.1'], notes: ['0.0.1'] },
  controls: {
    PublishConnect: Fake.control(
      Published,
      Schema.Struct({
        version: Schema.String.annotate({ examples: ['9.0.0'] }),
      }).annotate({
        description: 'Publishes the same Connect again, as a newer version.',
      }),
      ({ version }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          connect: [...now.connect, version],
        })),
    ),
    PublishTodos: Fake.control(
      Published,
      Schema.Struct({
        version: Schema.String.annotate({ examples: ['9.0.0'] }),
      }).annotate({
        description: 'Publishes the same Todos again, as a newer version.',
      }),
      ({ version }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          todos: [...now.todos, version],
        })),
    ),
    PublishNotes: Fake.control(
      Published,
      Schema.Struct({
        version: Schema.String.annotate({ examples: ['9.0.0'] }),
      }).annotate({
        description: 'Publishes the same Notes again, as a newer version.',
      }),
      ({ version }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          notes: [...now.notes, version],
        })),
    ),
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

const computer = ({ address }: (typeof COMPUTERS)[Machine]) => [
  ...cliPlatform,
  signIn(),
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
    haptics,
    published,
    downloads,
    appStorage,
    appCode,
    screenEdges,
    back,
    newBuild,
  ],
  {
    machines: {
      'ada-macbook': computer(COMPUTERS['ada-macbook']),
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

export const worldLayer = Layer.mergeAll(
  cloudLayer(CLOUD),
  connectServerLayer,
  inPageAppFramesLayer({
    [todos.manifest.id]: drawnInPage(todos.ui),
    [notesManifest.id]: drawNotes,
  }),
  fakeCloudLayer,
  launcherOn('ada-macbook'),
  launcherOn('ada-mini'),
).pipe(Layer.provideMerge(world.layer));
