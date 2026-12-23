import {
  Deferred,
  Effect,
  Layer,
  Queue,
  Redacted,
  Ref,
  Semaphore,
  Stream,
} from 'effect';
import type { Scope, Context } from 'effect';
import { HttpRouter, HttpServerRequest, HttpServerResponse } from 'effect/http';
import { RpcClient } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc';
import { Socket } from 'effect/socket';
import type { WantedApp } from '@kestack/connect-contracts/cloud-server/for-connect-server';
import { checkAbout } from '@kestack/connect-contracts/compatibility';
import {
  ConnectServerForAppServer,
  PATH as APP_SERVER_PATH,
} from '@kestack/connect-contracts/connect-server/for-app-server';
import type { Setup } from '@kestack/connect-contracts/connect-server/for-app-server';
import {
  ConnectServerForCloudUi,
  PATH as CLOUD_UI_PATH,
} from '@kestack/connect-contracts/connect-server/for-cloud-ui';
import type { AppsSeen } from '@kestack/connect-contracts/connect-server/for-cloud-ui';
import { Processes } from '@kestack/cli-platform';
import type { NodeProgram } from '@kestack/cli-platform';
import { processes } from '@kestack/cli-platform/fake';
import { Runtime } from '@kestack/kabuki';
import { FakeWorld } from '@kestack/kabuki/fake';
import {
  net,
  netHttpServerLayer,
  netServices,
} from '@kestack/rpc-toolkit/rpc/fake';
import { client } from '@kestack/rpc-toolkit/rpc/websocket';
import { Server } from '../actor-server/index.ts';
import { relayForwardingLayer } from '../services/forwarding/fake/index.ts';
import { routesFor } from '../run-server.ts';
import { AppFiles } from '../services/app-files/contract/index.ts';
import { secretAppKeysLayer } from '../services/app-keys/real/index.ts';
import { Cloud } from '../services/cloud/contract/index.ts';
import { Launcher } from '../services/launcher/contract/index.ts';
import { Tunnel } from '../services/tunnel/contract/index.ts';

export const COMPUTER = '10.0.0.3';
export const CONNECT = `http://${COMPUTER}`;
export const KEY = 'the-cloud-ui-key';

export const NEEDS: Readonly<Record<string, string>> = {
  'connect-server/for-app-server': '1.0',
  'cloud-ui/for-app-ui': '1.0',
};

export const wanted = (
  id: string,
  version = '1.0.0',
  state: WantedApp['state'] = 'Running',
): WantedApp => ({
  id,
  state,
  version,
  needs: NEEDS,
  manifest: {
    url: `https://apps.kestack.dev/${id}/${version}/app.json`,
    sha256: 'b'.repeat(64),
  },
  server: {
    url: `https://apps.kestack.dev/${id}/${version}/server.mjs`,
    sha256: 'a'.repeat(64),
  },
});

const about = (name: string) =>
  checkAbout('1.0')({ name, version: '1.0', description: 'Standing in' });

export const standIns = ({
  apps,
  withData,
  files,
  dataFolder,
}: {
  readonly apps: Ref.Ref<ReadonlyArray<WantedApp>>;
  readonly withData: ReadonlyArray<string>;
  readonly files: (release: {
    readonly id: string;
    readonly version: string;
  }) => string;
  readonly dataFolder: (id: string) => string;
}) => {
  const oneAtATime = Semaphore.makeUnsafe(1);
  return Layer.mergeAll(
    Layer.succeed(Cloud)({
      about: Effect.succeed(about('Cloud')),
      checkIn: () =>
        Effect.map(Ref.get(apps), (wanted) => ({ _tag: 'Run', apps: wanted })),
    }),
    Layer.succeed(Launcher)({
      about: Effect.succeed(about('Launcher')),
      checkWithCloud: Effect.void,
    }),
    Layer.succeed(Tunnel)({
      open: Effect.succeed({
        address: 'https://fake-1.kestack.dev',
        closed: Effect.never,
      }),
    }),
    Layer.succeed(AppFiles)({
      remembered: Effect.succeed(null),
      remember: () => Effect.void,
      install: (release) => Effect.succeed(files(release)),
      holdData: () => Effect.asVoid(oneAtATime.takeScoped(1)),
      dataFolder: (id) => Effect.succeed(dataFolder(id)),
      scan: Effect.succeed({ withData, versions: [] }),
      removeData: () => Effect.void,
      removeVersion: () => Effect.void,
    }),
    secretAppKeysLayer(Redacted.make('the-app-secret')),
  );
};

export const followSetup = (connect: string, pass: string) =>
  Effect.gen(function* () {
    const protocol = yield* Layer.build(
      client(ConnectServerForAppServer, {
        url: `${connect.replace(/^http/, 'ws')}${APP_SERVER_PATH}`,
        retryTransientErrors: false,
      }),
    );
    const rpc = yield* RpcClient.make(ConnectServerForAppServer).pipe(
      Effect.provideContext(protocol),
    );
    const setups = yield* Stream.toQueue(rpc.Setup({ pass }), {
      capacity: 'unbounded',
    });
    return { first: Queue.take(setups), rpc };
  });

const echoSocket = Effect.gen(function* () {
  const request = yield* HttpServerRequest.HttpServerRequest;
  const socket = yield* request.upgrade;
  const reader = yield* socket.reader;
  const writer = yield* socket.writer;
  while (true) {
    const frames = yield* reader.pull;
    if (frames.includes('bye'))
      return yield* writer.write(new Socket.CloseEvent(4000, 'bye'));
    yield* writer.writeAll(frames);
  }
}).pipe(Effect.scoped, Effect.ignore, Effect.as(HttpServerResponse.empty()));

export const echoApp = (program: NodeProgram) =>
  Effect.gen(function* () {
    const { first } = yield* followSetup(
      program.env['CONNECT_URL'] ?? '',
      program.env['APP_PASS'] ?? '',
    );
    const setup: Setup = yield* first;
    yield* Layer.build(
      HttpRouter.serve(
        Layer.mergeAll(
          HttpRouter.add(
            'GET',
            '/hello',
            Effect.map(HttpServerRequest.HttpServerRequest, (request) =>
              HttpServerResponse.jsonUnsafe({
                url: request.url,
                prefix: request.headers['x-forwarded-prefix'] ?? null,
                port: setup.port,
              }),
            ),
          ),
          HttpRouter.add(
            'POST',
            '/echo',
            Effect.flatMap(HttpServerRequest.HttpServerRequest, (request) =>
              Effect.map(request.text, (text) => HttpServerResponse.text(text)),
            ),
          ),
          HttpRouter.add('GET', '/ws', echoSocket),
        ),
        { disableListenLog: true },
      ).pipe(Layer.provide(netHttpServerLayer(COMPUTER, setup.port))),
    );
    return yield* Effect.never;
  });

export interface Started {
  readonly wanted: Ref.Ref<ReadonlyArray<WantedApp>>;
  readonly ui: RpcClient.FromGroup<
    typeof ConnectServerForCloudUi,
    RpcClientError.RpcClientError
  >;
  readonly appsSeen: (
    test: (seen: AppsSeen) => boolean,
  ) => Effect.Effect<AppsSeen>;
  readonly press: (
    control: string,
    payload?: object,
  ) => Effect.Effect<void, unknown>;
}

export const connectOnFakeNet = <A, E>(
  options: {
    readonly apps: ReadonlyArray<WantedApp>;
    readonly withData?: ReadonlyArray<string>;
    readonly programs?: Parameters<typeof processes>[0]['programs'];
  },
  test: (
    started: Started,
  ) => Effect.Effect<
    A,
    E,
    Scope.Scope | Context.Service.Identifier<(typeof netServices)[number]>
  >,
) => {
  const world = FakeWorld.make([
    net,
    processes({
      host: COMPUTER,
      gives: netServices,
      programs: options.programs ?? { echo: echoApp },
    }),
  ]);
  return Effect.gen(function* () {
    const wantedApps = yield* Ref.make(options.apps);
    const services = yield* Layer.build(
      Layer.mergeAll(
        standIns({
          apps: wantedApps,
          withData: options.withData ?? [],
          files: ({ id, version }) => `app-${id}-${version}`,
          dataFolder: (id) => `/data/${id}`,
        }),
        Layer.effect(Processes)(Effect.service(Processes)),
        relayForwardingLayer,
      ),
    );
    const runtime = yield* Runtime.scoped(Server, {
      layer: Layer.succeedContext(services),
      input: {
        computerId: 'ada-macbook',
        version: '1.0.0',
        connect: CONNECT,
        pace: { again: 20, longest: 200 },
      },
    });
    yield* Layer.build(
      HttpRouter.serve(routesFor({ key: KEY, server: runtime.root }), {
        disableListenLog: true,
      }).pipe(
        Layer.provide(Layer.succeedContext(services)),
        Layer.provide(netHttpServerLayer(COMPUTER)),
      ),
    );
    const protocol = yield* Layer.build(
      client(ConnectServerForCloudUi, {
        url: `ws://${COMPUTER}${CLOUD_UI_PATH}`,
        key: KEY,
      }),
    );
    const ui = yield* RpcClient.make(ConnectServerForCloudUi).pipe(
      Effect.provideContext(protocol),
    );
    const appsSeen = (test: (seen: AppsSeen) => boolean) =>
      Effect.gen(function* () {
        const found = yield* Deferred.make<AppsSeen>();
        yield* ui.Apps().pipe(
          Stream.runForEach((seen) =>
            test(seen) ? Deferred.succeed(found, seen) : Effect.void,
          ),
          Effect.raceFirst(Deferred.await(found)),
          Effect.orDie,
        );
        return yield* Deferred.await(found);
      }).pipe(Effect.timeout('5 seconds'), Effect.orDie);
    return yield* test({
      wanted: wantedApps,
      ui,
      appsSeen,
      press: (control, payload = {}) =>
        world.control('processes', control, payload),
    });
  }).pipe(Effect.scoped, Effect.provide(world.layer));
};
