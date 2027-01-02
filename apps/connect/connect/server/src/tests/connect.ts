import {
  Clock,
  Context,
  Deferred,
  Effect,
  Layer,
  Queue,
  Redacted,
  Ref,
  Schema,
  Semaphore,
  Stream,
} from 'effect';
import type { Scope } from 'effect';
import {
  FetchHttpClient,
  HttpRouter,
  HttpServerRequest,
  HttpServerResponse,
} from 'effect/http';
import { RpcClient } from 'effect/rpc';
import type { RpcClientError } from 'effect/rpc';
import { Socket } from 'effect/socket';
import type {
  ComputerSeen,
  WantedApp,
} from '@kestack/connect-contracts/cloud-server/for-connect-server';
import { checkAbout } from '@kestack/connect-contracts/compatibility';
import {
  ConnectServerForAppServer,
  PATH as APP_SERVER_PATH,
} from '@kestack/connect-contracts/connect-server/for-app-server';
import type { Setup } from '@kestack/connect-contracts/connect-server/for-app-server';
import {
  ConnectServerForConnectUi,
  PATH as CONNECT_UI_PATH,
  UPLOADS_PATH,
  UploadsCalls,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { AppsSeen } from '@kestack/connect-contracts/connect-server/for-connect-ui';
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
import type { AppServer } from '../services/app-files/contract/index.ts';
import { Folders } from '../services/folders/contract/index.ts';
import { folders } from '../services/folders/fake/index.ts';
import { LocalApps } from '../services/local-apps/contract/index.ts';
import { localApps } from '../services/local-apps/fake/index.ts';
import { AssistantData } from '../services/assistant-data/contract/index.ts';
import type {
  AgentRecord,
  ChatRecord,
  MemoryRecord,
  ScheduleRecord,
} from '../services/assistant-data/contract/index.ts';
import { assistantData } from '../services/assistant-data/fake/index.ts';
import { disk } from '../services/disk/fake/index.ts';
import { ShownFiles } from '../services/shown-files/contract/index.ts';
import { shownFiles } from '../services/shown-files/fake/index.ts';
import { UploadFiles } from '../services/upload-files/contract/index.ts';
import { uploadFiles } from '../services/upload-files/fake/index.ts';
import { Accounts } from '@kestack/ai-toolkit/accounts';
import { accounts } from '../services/accounts/fake/index.ts';
import { appToolsLayer } from '../services/app-tools/real/index.ts';
import { secretAppKeysLayer } from '../services/app-keys/real/index.ts';
import { Cloud } from '../services/cloud/contract/index.ts';
import { Launcher } from '../services/launcher/contract/index.ts';
import { Tunnel } from '../services/tunnel/contract/index.ts';

export const COMPUTER = '10.0.0.3';
export const CONNECT = `http://${COMPUTER}`;
export const KEY = 'the-connect-ui-key';
export const COMPUTER_ID = 'ada-macbook';
export const APP_SECRET = 'the-app-secret';

export const wanted = (
  id: string,
  sha256 = 'aaaa',
  state: WantedApp['state'] = 'Running',
): WantedApp => ({
  id,
  state,
  from: {
    _tag: 'Release',
    server: { url: `https://connect.test/files/${sha256}.mjs`, sha256 },
  },
});

export const local = (id: string, folder: string): WantedApp => ({
  id,
  state: 'Running',
  from: { _tag: 'Folder', folder },
});

const about = (name: string) =>
  checkAbout(1)({
    name,
    description: 'Standing in',
    revision: 1,
    minRevision: 1,
  });

export const standIns = ({
  apps,
  computers,
  withData,
  files,
  dataFolder,
}: {
  readonly apps: Ref.Ref<ReadonlyArray<WantedApp>>;
  readonly computers: Ref.Ref<ReadonlyArray<ComputerSeen>>;
  readonly withData: ReadonlyArray<string>;
  readonly files: (app: AppServer) => string;
  readonly dataFolder: (id: string) => string;
}) => {
  const held = new Map<string, Semaphore.Semaphore>();
  const heldOnce = (id: string) => {
    const known = held.get(id) ?? Semaphore.makeUnsafe(1);
    held.set(id, known);
    return known;
  };
  return Layer.mergeAll(
    Layer.succeed(Cloud)({
      about: Effect.succeed(about('Cloud')),
      checkIn: () =>
        Effect.gen(function* () {
          return {
            _tag: 'Run',
            apps: yield* Ref.get(apps),
            computers: yield* Ref.get(computers),
          };
        }),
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
      install: (app) => Effect.succeed(files(app)),
      folderFor: (id) => Effect.succeed(`/apps/${id}`),
      builds: () =>
        Effect.succeed({
          current: null,
          buildsWith: null,
          problem: null,
          history: [],
        }),
      keepBuilds: () => Effect.void,
      holdData: (id) => Effect.asVoid(heldOnce(id).takeScoped(1)),
      dataFolder: (id) => Effect.succeed(dataFolder(id)),
      scan: Effect.succeed({ withData, servers: [] }),
      removeData: () => Effect.void,
      removeServer: () => Effect.void,
    }),
    secretAppKeysLayer(Redacted.make(APP_SECRET)),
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
    const setups = yield* Stream.toQueue(rpc['Setup.Watch']({ pass }), {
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
  readonly computers: Ref.Ref<ReadonlyArray<ComputerSeen>>;
  readonly ui: RpcClient.FromGroup<
    typeof ConnectServerForConnectUi,
    RpcClientError.RpcClientError
  >;
  readonly uploads: RpcClient.FromGroup<
    typeof UploadsCalls,
    RpcClientError.RpcClientError
  >;
  readonly appsSeen: (
    test: (seen: AppsSeen) => boolean,
  ) => Effect.Effect<AppsSeen>;
  readonly press: (
    control: string,
    payload?: object,
  ) => Effect.Effect<void, unknown>;
  readonly pressFolders: (
    control: string,
    payload?: object,
  ) => Effect.Effect<void, unknown>;
  readonly pressAgents: (
    control: string,
    payload?: object,
  ) => Effect.Effect<void, unknown>;
  readonly pressDisk: (control: string) => Effect.Effect<void, unknown>;
  readonly pressUploads: (control: string) => Effect.Effect<void, unknown>;
  readonly agentHas: (
    prompt: string,
    pictures?: number,
  ) => Effect.Effect<void, unknown>;
  readonly pressData: (control: string) => Effect.Effect<void, unknown>;
}

const Handed = Schema.Struct({
  handed: Schema.Array(Schema.String),
  pictures: Schema.Finite,
});

const clockSetTo = (startsAt: number) =>
  Effect.map(Clock.Clock, (real): Clock.Clock => {
    const ahead = startsAt - real.currentTimeMillisUnsafe();
    const now = () => real.currentTimeMillisUnsafe() + ahead;
    const nanos = () =>
      real.currentTimeNanosUnsafe() + BigInt(ahead) * 1_000_000n;
    return {
      currentTimeMillisUnsafe: now,
      currentTimeMillis: Effect.sync(now),
      currentTimeNanosUnsafe: nanos,
      currentTimeNanos: Effect.sync(nanos),
      monotonicTimeNanosUnsafe: () => real.monotonicTimeNanosUnsafe(),
      monotonicTimeNanos: real.monotonicTimeNanos,
      sleep: (duration) => real.sleep(duration),
    };
  });

export const connectOnFakeNet = <A, E>(
  options: {
    readonly apps: ReadonlyArray<WantedApp>;
    readonly computers?: ReadonlyArray<ComputerSeen>;
    readonly withData?: ReadonlyArray<string>;
    readonly agents?: ReadonlyArray<AgentRecord>;
    readonly chats?: ReadonlyArray<ChatRecord>;
    readonly schedules?: ReadonlyArray<ScheduleRecord>;
    readonly memories?: ReadonlyArray<MemoryRecord>;
    readonly before?: Effect.Effect<void, unknown, UploadFiles>;
    readonly startsAt?: number;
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
    folders,
    localApps,
    assistantData,
    accounts,
    disk,
    uploadFiles,
    shownFiles,
  ]);
  return Effect.gen(function* () {
    const wantedApps = yield* Ref.make(options.apps);
    const computers = yield* Ref.make(options.computers ?? []);
    const services = yield* Layer.build(
      appToolsLayer.pipe(
        Layer.provideMerge(
          Layer.mergeAll(
            standIns({
              apps: wantedApps,
              computers,
              withData: options.withData ?? [],
              files: ({ id, server }) => `app-${id}-${server.sha256}`,
              dataFolder: (id) => `/data/${id}`,
            }),
            Layer.effect(Processes)(Effect.service(Processes)),
            Layer.effect(Folders)(Effect.service(Folders)),
            Layer.effect(LocalApps)(Effect.service(LocalApps)),
            Layer.effect(AssistantData)(Effect.service(AssistantData)),
            Layer.effect(Accounts)(Effect.service(Accounts)),
            Layer.effect(UploadFiles)(Effect.service(UploadFiles)),
            Layer.effect(ShownFiles)(Effect.service(ShownFiles)),
            Layer.effect(FetchHttpClient.Fetch)(FetchHttpClient.Fetch),
            relayForwardingLayer,
          ),
        ),
      ),
    );
    const data = Context.get(services, AssistantData);
    yield* Effect.forEach(options.agents ?? [], data.keepAgent);
    yield* Effect.forEach(options.chats ?? [], data.keepChat);
    yield* Effect.forEach(options.schedules ?? [], data.keepSchedule);
    yield* Effect.forEach(options.memories ?? [], data.keepMemory);
    yield* Effect.orDie(
      Effect.provideContext(options.before ?? Effect.void, services),
    );
    const runtime = yield* Runtime.scoped(Server, {
      layer: Layer.succeedContext(services),
      input: {
        computerId: COMPUTER_ID,
        sha256: 'connect',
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
      client(ConnectServerForConnectUi, {
        url: `ws://${COMPUTER}${CONNECT_UI_PATH}`,
        key: KEY,
      }),
    );
    const ui = yield* RpcClient.make(ConnectServerForConnectUi).pipe(
      Effect.provideContext(protocol),
    );
    const forUploads = yield* Layer.build(
      client(UploadsCalls, {
        url: `ws://${COMPUTER}${UPLOADS_PATH}`,
        key: KEY,
        binary: true,
      }),
    );
    const uploads = yield* RpcClient.make(UploadsCalls).pipe(
      Effect.provideContext(forUploads),
    );
    const appsSeen = (test: (seen: AppsSeen) => boolean) =>
      Effect.gen(function* () {
        const found = yield* Deferred.make<AppsSeen>();
        yield* ui['Apps.Watch']().pipe(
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
      computers,
      ui,
      uploads,
      appsSeen,
      press: (control, payload = {}) =>
        world.control('processes', control, payload),
      pressFolders: (control, payload = {}) =>
        world.control('localApps', control, payload),
      pressAgents: (control, payload = {}) =>
        world.control('accounts', control, payload),
      pressDisk: (control) => world.control('disk', control, {}),
      pressUploads: (control) => world.control('uploadFiles', control, {}),
      agentHas: (prompt, pictures = 0) =>
        world.fakes.pipe(
          Stream.filter((fakes) =>
            fakes.some(({ name, value }) => {
              if (name !== 'accounts') return false;
              const now = Schema.decodeUnknownSync(Handed)(value);
              return now.handed.includes(prompt) && now.pictures >= pictures;
            }),
          ),
          Stream.runHead,
          Effect.timeout('3 seconds'),
          Effect.asVoid,
        ),
      pressData: (control) => world.control('assistantData', control, {}),
    });
  }).pipe(
    Effect.scoped,
    Effect.provide(world.layer),
    Effect.provideServiceEffect(
      Clock.Clock,
      clockSetTo(options.startsAt ?? Date.now()),
    ),
  );
};
