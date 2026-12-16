import {
  Deferred,
  Effect,
  Layer,
  Logger,
  Option,
  Stream,
  SubscriptionRef,
} from 'effect';
import { vi } from 'vitest';
import type { Fake } from '@kestack/kabuki/fake';
import { Runtime } from '@kestack/kabuki';
import type {
  PluginRun,
  Report,
} from '@kestack/connect-cloud-contract/heartbeat';
import type { Runner as Kind } from '@kestack/connect-plugin-contract/shared';
import { HOST_API_GENERATION } from '@kestack/connect-plugin-contract/server';
import {
  Cloudflared,
  TunnelFailed,
} from '../../../services/cloudflared/contract/index.js';
import {
  type ComputerAnswers,
  Computer,
} from '../../../services/computer/contract/index.js';
import {
  type Answers,
  type PluginsAnswers,
  Control,
} from '../../../services/control/contract/index.js';
import {
  Heartbeat,
  type ReportAnswer,
} from '../../../services/heartbeat/contract/index.js';
import {
  type Release,
  ReleaseUnavailable,
  Releases,
} from '../../../services/releases/contract/index.js';
import {
  type BeginAsked,
  type HostAnswers,
  HostFailed,
  MoveFailed,
  type MovedDefaults,
  Runner,
} from '../../../services/runner/contract/index.js';
import {
  PortFailed,
  Server,
  type ServerOptions,
} from '../../../services/server/contract/index.js';
import {
  SignIn,
  SignInFailed,
  type User,
} from '../../../services/sign-in/contract/index.js';
import { agents } from '../../../services/agents/fake/index.js';
import { chats } from '../../../services/chats/fake/index.js';
import { door } from '../../../services/door/fake/index.js';
import { secrets } from '../../../services/secrets/fake/index.js';
import { Store, StoreFailed } from '../../../services/store/contract/index.js';
import { target } from '../../../services/target/fake/index.js';
import { Cli, type Input, type Settings } from '../../index.js';

export const ADA: User = { id: 'ada', email: 'ada@kestack.test' };

export const plugin = (
  name: string,
  version: string,
  more: Partial<Omit<PluginRun, 'plugin' | 'source'>> = {},
): PluginRun => ({
  plugin: name,
  source: { _tag: 'Folder', path: `/src/${name}@${version}` },
  official: more.official ?? false,
  on: more.on ?? true,
  running: more.running ?? true,
  runner: more.runner ?? 'process',
  credential: more.credential ?? `credential.${name}`,
});

export const answering =
  (...plugins: ReadonlyArray<PluginRun>) =>
  (): ReportAnswer => ({ _tag: 'Answered', plugins });

export interface Published {
  readonly hostApi?: number | null;
  readonly tables?: string | null;
  readonly title?: string;
  readonly checks?: boolean;
  readonly runs?: ReadonlyArray<Kind>;
}

export interface WorldOptions {
  readonly saved?: User | null;
  readonly signIn?: Effect.Effect<User, SignInFailed>;
  readonly signInAgain?: Effect.Effect<User, SignInFailed>;
  readonly answer?: (count: number, report: Report) => ReportAnswer;
  readonly portFails?: boolean;
  readonly openFails?: number;
  readonly startFails?: (plugin: string) => boolean;
  readonly hostFails?: number;
  readonly dockerDown?: boolean;
  readonly noRelease?: (plugin: string) => boolean;
  readonly published?: Readonly<Record<string, Published>>;
  readonly moveFails?: number;
  readonly moved?: MovedDefaults;
  readonly forced?: ReadonlyArray<string>;
  readonly forcedUnreadable?: boolean;
  readonly missing?: Readonly<Record<string, ReadonlyArray<string>>>;
}

interface Ran {
  readonly last: string | null;
  readonly tables: ReadonlyArray<string>;
  readonly aside: number;
}

export const world = (options: WorldOptions = {}) => {
  const events: Array<string> = [];
  const reports: Array<Report> = [];
  const running = new Map<string, Deferred.Deferred<number>>();
  const credentials = new Map<string, string>();
  let server: ServerOptions | null = null;
  let answers: Answers | null = null;
  let pluginsAnswers: PluginsAnswers | null = null;
  let computerAt: string | null = null;
  let computerAnswers: ComputerAnswers | null = null;
  let host: HostAnswers | null = null;
  let hostPort: number | null = null;
  let ports = 41000;
  const tokens = new Map<string, string>();
  const warnings: Array<string> = [];
  let opens = 0;
  let hostTries = 0;
  const moves: Array<string> = [];
  const begun: Array<BeginAsked> = [];
  const ran = new Map<string, Ran>();
  const forced = new Set<string>(options.forced ?? []);
  const state = {
    answer:
      options.answer ??
      ((): ReportAnswer => ({ _tag: 'Answered', plugins: [] })),
    reachable: true,
    checks: 0,
    startFails: options.startFails ?? (() => false),
    missing: { ...options.missing } as Record<string, ReadonlyArray<string>>,
    published: { ...options.published } as Record<string, Published>,
  };

  const signIn = SignIn.of({
    saved: Effect.sync(() => {
      events.push('saved');
      return options.saved ?? null;
    }),
    signIn: Effect.suspend(() => {
      events.push('signIn');
      return options.signIn ?? Effect.succeed(ADA);
    }),
    signInAgain: Effect.suspend(() => {
      events.push('signInAgain');
      return options.signInAgain ?? Effect.succeed(ADA);
    }),
    signOut: Effect.sync(() => void events.push('signOut')),
    signing: Layer.empty as Layer.Layer<unknown>,
  });

  const store = Store.of({
    connection: Effect.succeed(null),
    claim: ({ name }) => Effect.succeed({ id: 'connection-1', name }),
    forget: Effect.void,
    authWorker: () => Effect.succeed(null),
    keepAuthWorker: () => Effect.void,
    forced: options.forcedUnreadable
      ? Effect.fail(new StoreFailed({ message: 'ke-connect.db is busy' }))
      : Effect.sync(() => [...forced]),
    force: (plugin) => Effect.sync(() => void forced.add(plugin)),
    keepForced: ({ add, remove }) =>
      Effect.sync(() => {
        for (const plugin of remove) forced.delete(plugin);
        for (const plugin of add) forced.add(plugin);
      }),
    signInTable: Layer.empty as never,
    agentsOn: Effect.succeed(['claude']),
    keepAgentsOn: () => Effect.void,
    models: Effect.succeed([{ provider: 'claude', model: 'claude-small' }]),
    keepModels: () => Effect.void,
  });

  const heartbeat = Heartbeat.of({
    report: (report) =>
      Effect.sync(() => {
        reports.push(report);
        return state.answer(reports.length, report);
      }),
    remove: () => Effect.void,
  });

  const control = Control.of({
    answer: (given) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          answers = given;
        }),
        () =>
          Effect.sync(() => {
            answers = null;
          }),
      ),
    answerPlugins: (given) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          pluginsAnswers = given;
        }),
        () =>
          Effect.sync(() => {
            pluginsAnswers = null;
          }),
      ),
  });

  const listening = Server.of({
    listen: (given) =>
      options.portFails
        ? Effect.fail(new PortFailed({ message: 'port 1 is taken' }))
        : Effect.acquireRelease(
            Effect.sync(() => {
              server = given;
              events.push('listen');
              return 4242;
            }),
            () => Effect.sync(() => void events.push('unlisten')),
          ),
  });

  const cloudflared = Cloudflared.of({
    open: () =>
      Effect.suspend(() => {
        opens++;
        if (opens <= (options.openFails ?? 0))
          return Effect.fail(new TunnelFailed({ message: 'no network' }));
        const url = `https://t${opens}.trycloudflare.com`;
        return Effect.acquireRelease(
          Effect.sync(() => {
            events.push(`open ${url}`);
            return { url, closed: Effect.never };
          }),
          () => Effect.sync(() => void events.push(`close ${url}`)),
        );
      }),
    reachable: () =>
      Effect.sync(() => {
        state.checks += 1;
        return state.reachable;
      }),
  });

  const runnerOf = (kind: Kind) => ({
    available: Effect.sync(() =>
      kind === 'docker' && options.dockerDown
        ? ({ _tag: 'Unavailable', why: 'Docker is not available' } as const)
        : ({ _tag: 'Available' } as const),
    ),
    checks: (file: string) =>
      Effect.sync(() => {
        const [plugin, version] = file.split('/').slice(-3);
        events.push(`check ${plugin}@${version} on ${kind}`);
        return state.missing[`${plugin}@${version}`] ?? [];
      }),
    start: (start: {
      readonly id: string;
      readonly file: string;
      readonly token: string;
      readonly hostPort: number;
      readonly credential: string;
    }) =>
      Effect.gen(function* () {
        const plugin = start.id.split('/')[1] ?? '';
        const version = start.file.split('/').at(-2) ?? '';
        const key = `${plugin}@${version}`;
        events.push(`start ${key} on ${kind}`);
        tokens.set(key, start.token);
        credentials.set(key, start.credential);
        const exited = yield* Deferred.make<number>();
        running.set(key, exited);
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            running.delete(key);
            events.push(`stop ${key}`);
          }),
        );
        const tell = host;
        if (tell !== null)
          yield* Effect.forkScoped(
            Effect.gen(function* () {
              yield* tell.setStatus(start.token, {
                _tag: 'Starting',
                line: 'warming up',
              });
              yield* tell.setStatus(
                start.token,
                state.startFails(plugin)
                  ? { _tag: 'Failed', why: `${plugin} would not start` }
                  : { _tag: 'Ready' },
              );
            }).pipe(Effect.ignore),
          );
        return {
          exited: Effect.map(Deferred.await(exited), (code) => ({
            code,
            log: ['crashed'],
          })),
          tail: Effect.succeed(['boom']),
          stop: Effect.void,
        };
      }),
  });

  const runner = Runner.of({
    moveDefaults: (home) =>
      Effect.suspend(() => {
        moves.push(home);
        return moves.length <= (options.moveFails ?? 0)
          ? Effect.fail(new MoveFailed({ message: 'the disk is busy' }))
          : Effect.succeed(
              options.moved ?? { moved: [], left: [], packages: [] },
            );
      }),
    take: ({ from }) => Effect.succeed(from),
    check: ({ home, tables }) =>
      Effect.sync(() => {
        const plugin = home.folder.split('/').at(-1) ?? '';
        const kept = ran.get(plugin);
        const breaks =
          tables === null || kept === undefined
            ? []
            : kept.tables
                .filter((earlier) => earlier !== tables)
                .map((earlier) => `table ${earlier} is no longer declared`);
        return { last: kept?.last ?? null, breaks };
      }),
    begin: (asked) =>
      Effect.sync(() => {
        begun.push(asked);
        const plugin = asked.home.folder.split('/').at(-1) ?? '';
        const kept = ran.get(plugin);
        const previous = kept?.last ?? null;
        const aside =
          asked.fresh && kept !== undefined && previous !== asked.version;
        const tag = previous ?? 'earlier';
        ran.set(plugin, {
          last: asked.version,
          tables: [
            ...(aside ? [] : (kept?.tables ?? [])),
            ...(asked.tables === null ? [] : [asked.tables]),
          ],
          aside: (kept?.aside ?? 0) + (aside ? 1 : 0),
        });
        return {
          previous,
          setAside: aside ? [`plugin.${tag}.db`] : [],
        };
      }),
    runner: runnerOf,
    port: Effect.sync(() => ports++),
    host: (given) =>
      Effect.suspend(() =>
        ++hostTries <= (options.hostFails ?? 0)
          ? Effect.fail(new HostFailed({ message: 'port 2 is still in use' }))
          : Effect.acquireRelease(
              Effect.sync(() => {
                host = given;
                hostPort = 4343;
                return 4343;
              }),
              () =>
                Effect.sync(() => {
                  host = null;
                  hostPort = null;
                }),
            ),
      ),
  });

  const releaseOf = (plugin: string, version: string): Release => {
    const given = state.published[`${plugin}@${version}`] ?? {};
    return {
      version,
      folder: `/cache/packages/${plugin}/${version}`,
      title: given.title ?? plugin,
      reach: null,
      ...(given.checks === true ? { checks: true } : {}),
      ...(given.runs === undefined ? {} : { runs: given.runs }),
      hostApi:
        given.hostApi === undefined ? HOST_API_GENERATION : given.hostApi,
      tables: given.tables ?? null,
    };
  };

  const releases = Releases.of({
    newest: (plugin, source) =>
      options.noRelease?.(plugin)
        ? Effect.fail(
            new ReleaseUnavailable({ why: `${plugin} has no Release yet` }),
          )
        : Effect.succeed(
            releaseOf(
              plugin,
              source._tag === 'Folder'
                ? source.path.slice(source.path.indexOf('@') + 1)
                : '0.0.1',
            ),
          ),
    kept: (plugin, version) =>
      Effect.sync(() =>
        ran.get(plugin)?.last === version ? releaseOf(plugin, version) : null,
      ),
  });

  const computer = Computer.of({
    answer: (socket, given) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          computerAt = socket;
          computerAnswers = given;
        }),
        () =>
          Effect.sync(() => {
            computerAt = null;
            computerAnswers = null;
          }),
      ),
  });

  const layer = Layer.mergeAll(
    Layer.succeed(SignIn, signIn),
    Layer.succeed(Store, store),
    Layer.succeed(Heartbeat, heartbeat),
    Layer.succeed(Control, control),
    Layer.succeed(Server, listening),
    Layer.succeed(Cloudflared, cloudflared),
    Layer.succeed(Runner, runner),
    Layer.succeed(Releases, releases),
    Layer.succeed(Computer, computer),
    fakeLayer(agents),
    fakeLayer(secrets),
    fakeLayer(chats),
    fakeLayer(door),
    fakeLayer(target),
    Logger.layer(
      [
        Logger.make(({ logLevel, message }) => {
          if (logLevel === 'Warn')
            warnings.push(
              (Array.isArray(message) ? message : [message]).join(' '),
            );
        }),
      ],
      { mergeWithExisting: true },
    ),
  );

  return {
    layer,
    events,
    reports,
    warnings,
    state,
    hostTries: () => hostTries,
    moves: () => [...moves],
    begun: () => [...begun],
    ran: (plugin: string) => ran.get(plugin) ?? null,
    forced: () => [...forced],
    force: (plugin: string) =>
      Effect.suspend(() =>
        pluginsAnswers === null
          ? Effect.die(new Error('The Plugins are not answering'))
          : pluginsAnswers.force(plugin),
      ),
    running: () => [...running.keys()].sort(),
    server: () => server,
    answers: () => answers,
    computer: () => ({ socket: computerAt, answers: computerAnswers }),
    host: () => host,
    hostPort: () => hostPort,
    token: (key: string) => tokens.get(key) ?? null,
    credential: (key: string) => credentials.get(key) ?? null,
    crash: (key: string, code = 1) =>
      Effect.suspend(() => {
        const exited = running.get(key);
        return exited === undefined
          ? Effect.die(new Error(`${key} is not running`))
          : Deferred.succeed(exited, code);
      }),
  };
};

export type World = ReturnType<typeof world>;

const fakeLayer = <S, Out>(fake: Fake<string, S, Out, never, never>) =>
  Layer.unwrap(
    Effect.map(SubscriptionRef.make(fake.initial), (state) =>
      fake.layer(state),
    ),
  );

type SettingsGiven = Partial<Omit<Settings, 'tunnel'>> & {
  readonly tunnel?: Partial<Settings['tunnel']>;
};

export const inputOf = (settings: SettingsGiven = {}): Input => ({
  connection: {
    name: 'main',
    computerName: 'Ada-MacBook',
    cloud: 'https://connect.test',
    version: '1.0.0',
    kind: 'mac',
  },
  settings: {
    heartbeatEvery: 20,
    firstRetryAfter: 10,
    releasesEvery: 15_000,
    ...settings,
    tunnel: {
      port: 0,
      reachEvery: 20,
      rotateKeyEvery: 60 * 60 * 1000,
      ...settings.tunnel,
    },
    home: '/share/kestack/connect/main',
    computerSocket: '/run/k/computer.sock',
  },
});

export const start = (host: World, settings: SettingsGiven = {}) =>
  Effect.gen(function* () {
    const running = yield* Runtime.scoped(Cli, {
      input: inputOf(settings),
      layer: host.layer,
    });
    const now = () => running.root;
    const stopped = Stream.unwrap(
      Effect.map(running.changes, Stream.fromQueue),
    ).pipe(
      Stream.map(() => now().state),
      Stream.merge(Stream.sync(() => now().state)),
      Stream.filter((state) => state._tag === 'Stopped'),
      Stream.runHead,
      Effect.map(Option.getOrThrow),
      Effect.map(({ why }) => why),
    );
    return { now, stopped };
  });

export const eventually = (assertion: () => void, timeout = 3_000) =>
  Effect.promise(() => vi.waitFor(assertion, { timeout, interval: 5 }));
