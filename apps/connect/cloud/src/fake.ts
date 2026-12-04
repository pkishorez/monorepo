import { Effect, Layer, Stream } from 'effect';
import type { Principal } from '@kestack/auth-toolkit';
import {
  fakeGuard,
  fakeSigning,
  signIn,
  type SignInState,
} from '@kestack/auth-toolkit/fake';
import { BotPlugin } from '@kestack/connect-plugin-bot/api';
import * as bot from '@kestack/connect-plugin-bot/fake';
import { CodePlugin } from '@kestack/connect-plugin-code/api';
import * as code from '@kestack/connect-plugin-code/fake';
import todosServer from '@kestack/connect-plugin-todos/server';
import boardServer from '@kestack/connect-plugin-board/server';
import habitsServer from '@kestack/connect-plugin-habits/server';
import notesServer from '@kestack/connect-plugin-notes/server';
import { VideoPlugin } from '@kestack/connect-plugin-video/api';
import * as video from '@kestack/connect-plugin-video/fake';
import type { AnyPluginServer } from '@kestack/connect-plugin';
import { FakeWorld } from '@kestack/kabuki/fake';
import { client as inProcess } from '@kestack/rpc-toolkit/rpc/in-process';
import { versionedClient } from '@kestack/rpc-toolkit/rpc/version-gap';
import { IDB } from '@kestack/std-toolkit/db/idb';
import {
  appHandlers,
  catalogLayer,
  connectionsOver,
  cloudTable,
  heartbeatHandlers,
} from './server/index.ts';
import { AppApi } from './server/rpc/app/contract/index.ts';
import {
  HeartbeatApi,
  type Report,
  type Runner,
} from '@kestack/connect/heartbeat';
import { Cloud } from './services/cloud/contract/index.ts';
import { cloud, reachableOnly } from './services/cloud/fake/index.ts';
import { network } from './services/network/fake/index.ts';
import {
  type FakePlugin,
  pluginsInTab,
} from './services/plugins/fake/index.ts';
import { computers, reachInTab } from './services/reach/fake/index.ts';
import './fake.css';

const YOU = 'you@kestack.test';

const you = {
  id: `local_${btoa(YOU).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`,
  email: YOU,
  name: 'Ada Lovelace',
};

const SESSION = 'connect:fake-session';

const firstSession: SignInState = {
  accounts: [you],
  active: you.id,
  asking: null,
};

const savedSession = (): SignInState => {
  try {
    const saved = JSON.parse(localStorage.getItem(SESSION) ?? 'null') as {
      readonly accounts?: SignInState['accounts'];
      readonly active?: SignInState['active'];
    } | null;
    return saved && Array.isArray(saved.accounts)
      ? { accounts: saved.accounts, active: saved.active ?? null, asking: null }
      : firstSession;
  } catch {
    return firstSession;
  }
};

export const world = FakeWorld.make(
  [
    signIn(),
    computers,
    network,
    cloud,
    ...bot.fakes,
    ...code.fakes,
    ...video.fakes,
  ],
  { start: { signIn: savedSession() } },
);

type Faked = Layer.Success<typeof world.layer>;

const keepSession = Layer.effectDiscard(
  Effect.forkScoped(
    Stream.runForEach(world.fakes, (fakes) =>
      Effect.sync(() => {
        const now = fakes.find(({ name }) => name === 'signIn')?.value as
          | SignInState
          | undefined;
        if (now)
          localStorage.setItem(
            SESSION,
            JSON.stringify({ accounts: now.accounts, active: now.active }),
          );
      }),
    ),
  ),
);

const unbuilt = (name: string) =>
  `<!doctype html><body style="font:16px system-ui;padding:24px"><p>The ${name} page is not built yet. Run <code>pnpm --filter '@kestack/connect-plugin-${name}' build</code>, then reload.</p></body>`;

const built = (name: string, load: () => Promise<{ default: string }>) => () =>
  load().then(
    (loaded) => loaded.default,
    () => unbuilt(name),
  );

const serversOver = (fakes: Layer.Layer<Faked>) => ({
  todos: todosServer,
  bot: bot.fakeServerOver(fakes),
  video: video.fakeServerOver(fakes),
  code: code.fakeServerOver(fakes, { long: 2000 }),
});

const OFFICIAL = {
  todos: {
    contract: todosServer.contract,
    page: () => import('@kestack/connect-plugin-todos/ui'),
  },
  bot: {
    contract: BotPlugin,
    page: () => import('@kestack/connect-plugin-bot/ui'),
  },
  video: {
    contract: VideoPlugin,
    page: () => import('@kestack/connect-plugin-video/ui'),
  },
  code: {
    contract: CodePlugin,
    page: () => import('@kestack/connect-plugin-code/ui'),
  },
};

const LOCAL = {
  notes: {
    server: notesServer,
    page: () => import('@kestack/connect-plugin-notes/ui'),
    html: built(
      'notes',
      () => import('@kestack/connect-plugin-notes/ui.html?raw'),
    ),
  },
  board: {
    server: boardServer,
    page: () => import('@kestack/connect-plugin-board/ui'),
    html: built(
      'board',
      () => import('@kestack/connect-plugin-board/ui.html?raw'),
    ),
  },
  habits: {
    server: habitsServer,
    page: () => import('@kestack/connect-plugin-habits/ui'),
    html: built(
      'habits',
      () => import('@kestack/connect-plugin-habits/ui.html?raw'),
    ),
  },
};

const SEEDS: ReadonlyArray<{
  readonly plugin: string;
  readonly name: string;
  readonly runner: Runner;
  readonly running: boolean;
}> = [
  { plugin: 'todos', name: 'default', runner: 'process', running: true },
  { plugin: 'todos', name: 'work', runner: 'docker', running: true },
  { plugin: 'bot', name: 'default', runner: 'process', running: true },
  { plugin: 'video', name: 'default', runner: 'process', running: true },
  { plugin: 'code', name: 'default', runner: 'process', running: true },
  { plugin: 'todos', name: 'old', runner: 'process', running: false },
];

const fakeHash = (name: string) =>
  Array.from(new TextEncoder().encode(name), (byte) =>
    byte.toString(16).padStart(2, '0'),
  )
    .join('')
    .padEnd(64, '0')
    .slice(0, 64);

const listingOf = (
  { contract }: Pick<AnyPluginServer, 'contract'>,
  hash: string,
  ui: { readonly component: boolean; readonly html: boolean },
) => ({
  name: contract.name,
  about: contract.about,
  mcp: contract.mcp,
  hash,
  minConnect: '0.0.6',
  ui,
});

const localHash = (name: string) => fakeHash(`local ${name}`);

const FAKE_PLUGINS: ReadonlyArray<FakePlugin> = [
  ...Object.entries(OFFICIAL).map(([name, { contract, page }]) => ({
    listing: listingOf({ contract }, fakeHash(name), {
      component: true,
      html: false,
    }),
    local: false,
    page,
    html: null,
  })),
  ...Object.entries(LOCAL).map(([name, { server, page, html }]) => ({
    listing: listingOf(server, localHash(name), {
      component: true,
      html: true,
    }),
    local: true,
    page,
    html,
  })),
];

const LOCALS = Object.fromEntries(
  Object.entries(LOCAL).map(([name, { server }]) => [
    name,
    { server, hash: localHash(name) },
  ]),
);

const catalog = Object.fromEntries(
  Object.values(OFFICIAL).map(({ contract: { name, about, mcp } }) => [
    name,
    {
      hash: fakeHash(name),
      url: 'https://connect.fake',
      minConnect: '0.0.6',
      enabledByDefault: false,
      about,
      mcp,
    },
  ]),
);

const table = Layer.unwrap(
  Effect.sync(
    () =>
      IDB.bind(cloudTable, {
        database: IDB.database({ databaseName: 'connect:fake-cloud' }),
        mode: 'disposable',
      }).layer,
  ),
);

const middle = Layer.unwrap(
  Effect.gen(function* () {
    yield* Effect.logDebug('kestack-fake: Connect Cloud runs in this tab');
    const services = yield* Layer.build(
      Layer.mergeAll(catalogLayer({ catalog }), connectionsOver(table)),
    );
    const given = Layer.succeedContext(services);
    const app = yield* Layer.build(
      inProcess(
        AppApi,
        Layer.mergeAll(
          appHandlers(null).pipe(Layer.provide(given)),
          fakeGuard.rpc(),
        ),
      ),
    );
    const reached = yield* versionedClient(AppApi).pipe(
      Effect.provideContext(app),
      Effect.flatMap(reachableOnly),
    );
    const cloudAs = (signedIn: Principal) =>
      Effect.gen(function* () {
        const protocol = yield* Layer.build(
          inProcess(
            HeartbeatApi,
            Layer.mergeAll(
              heartbeatHandlers.pipe(Layer.provide(given)),
              fakeGuard.rpc({ as: signedIn }),
            ),
          ),
        );
        const beat = yield* versionedClient(HeartbeatApi).pipe(
          Effect.provideContext(protocol),
          Effect.provide(fakeSigning(signedIn)),
        );
        const appProtocol = yield* Layer.build(
          inProcess(
            AppApi,
            Layer.mergeAll(
              appHandlers(null).pipe(Layer.provide(given)),
              fakeGuard.rpc({ as: signedIn }),
            ),
          ),
        );
        const user = yield* versionedClient(AppApi).pipe(
          Effect.provideContext(appProtocol),
          Effect.provide(fakeSigning(signedIn)),
        );
        const seed = (id: string) =>
          Effect.forEach(
            SEEDS,
            ({ running, ...instance }) =>
              Effect.andThen(
                user.AddInstance({ id, ...instance }),
                running
                  ? Effect.void
                  : user.StopInstance({
                      id,
                      plugin: instance.plugin,
                      name: instance.name,
                    }),
              ),
            { discard: true },
          ).pipe(Effect.ignore);
        return {
          report: (report: Report) => beat.Report(report).pipe(Effect.orDie),
          seed,
        };
      });
    return Layer.mergeAll(
      Layer.succeed(Cloud, reached),
      reachInTab({
        cloud: cloudAs,
        servers: serversOver(
          Layer.succeedContext(yield* Effect.context<Faked>()),
        ),
        locals: LOCALS,
      }),
      pluginsInTab(FAKE_PLUGINS),
    );
  }),
);

export const layer = Layer.merge(middle, keepSession).pipe(
  Layer.provideMerge(world.layer),
);
