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
import { Runtime } from '@kestack/kabuki';
import type { PluginUses } from '@kestack/connect-plugin';
import type { Listing, Listings } from '@kestack/connect-registry';
import type {
  Instance,
  Report,
  Runner,
} from '../../../server/rpc/heartbeat/contract/index.js';
import {
  Cloud,
  type ReportAnswer,
} from '../../../services/cloud/contract/index.js';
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
  Control,
} from '../../../services/control/contract/index.js';
import {
  type HostAnswers,
  HostFailed,
  Plugins,
  ReleaseUnavailable,
} from '../../../services/plugins/contract/index.js';
import {
  Registry,
  RegistryRefused,
} from '../../../services/registry/contract/index.js';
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
import { Store } from '../../../services/store/contract/index.js';
import { Connect, type Input, type Settings } from '../../index.js';

export const ADA: User = { id: 'ada', email: 'ada@kestack.test' };

export const hash = (letter: string) => letter.repeat(64);

export const release = (letter: string, minConnect = '0.0.0') => ({
  hash: hash(letter),
  url: `https://releases.test/${letter}.mjs`,
  minConnect,
});

export const instance = (
  plugin: string,
  letter: string,
  more: Partial<Omit<Instance, 'plugin' | 'release'>> & {
    readonly minConnect?: string;
  } = {},
): Instance => ({
  plugin,
  name: more.name ?? 'default',
  runner: more.runner ?? 'process',
  running: more.running ?? true,
  release: release(letter, more.minConnect),
});

export const answering =
  (...instances: ReadonlyArray<Instance>) =>
  (): ReportAnswer => ({ _tag: 'Answered', instances, computers: [] });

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
  readonly locals?: Listings;
  readonly pages?: Readonly<Record<string, string>>;
  readonly uses?: Readonly<Record<string, PluginUses>>;
}

export const local = (name: string, letter: string): Listing => ({
  name,
  about: `${name}, kept here`,
  mcp: false,
  hash: hash(letter),
  minConnect: '0.0.0',
  ui: { component: false, html: true },
});

export const world = (options: WorldOptions = {}) => {
  const events: Array<string> = [];
  const reports: Array<Report> = [];
  const running = new Map<string, Deferred.Deferred<number>>();
  let server: ServerOptions | null = null;
  let answers: Answers | null = null;
  let computerAt: string | null = null;
  let computerAnswers: ComputerAnswers | null = null;
  let host: HostAnswers | null = null;
  let hostPort: number | null = null;
  let ports = 41000;
  const tokens = new Map<string, string>();
  const warnings: Array<string> = [];
  let opens = 0;
  let hostTries = 0;
  const state = {
    answer:
      options.answer ??
      ((): ReportAnswer => ({
        _tag: 'Answered',
        instances: [],
        computers: [],
      })),
    reachable: true,
    startFails: options.startFails ?? (() => false),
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
    signInTable: Layer.empty as never,
  });

  const cloud = Cloud.of({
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
    reachable: () => Effect.sync(() => state.reachable),
  });

  const runnerOf = (kind: Runner) => ({
    available: Effect.sync(() =>
      kind === 'docker' && options.dockerDown
        ? ({ _tag: 'Unavailable', why: 'Docker is not available' } as const)
        : ({ _tag: 'Available' } as const),
    ),
    start: (start: {
      readonly id: string;
      readonly file: string;
      readonly token: string;
      readonly hostPort: number;
    }) =>
      Effect.gen(function* () {
        const plugin = start.id.split('/')[1] ?? '';
        const key = `${start.id.split('/').slice(1).join('/')}@${start.file.split('/').at(-2)?.[0] ?? ''}`;
        events.push(`start ${key} on ${kind}`);
        tokens.set(key, start.token);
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

  const plugins = Plugins.of({
    release: ({ plugin, release: asked }) =>
      options.noRelease?.(plugin)
        ? Effect.fail(
            new ReleaseUnavailable({
              why: `${plugin} has no file; run the build`,
            }),
          )
        : Effect.succeed({
            file: `/cache/packages/${asked.hash}/server.mjs`,
            uses: options.uses?.[plugin] ?? [],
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

  const locals = Effect.runSync(
    SubscriptionRef.make<Listings>(options.locals ?? []),
  );
  const reserved: Array<ReadonlyArray<string>> = [];

  const registry = Registry.of({
    locals: SubscriptionRef.changes(locals),
    reserve: (names) => Effect.sync(() => void reserved.push(names)),
    add: () =>
      Effect.fail(new RegistryRefused({ why: 'it has no plugin.json' })),
    remove: (name) =>
      SubscriptionRef.modify(locals, (now) => [
        now.some((each) => each.name === name),
        now.filter((each) => each.name !== name),
      ]),
    file: (at, file) =>
      Effect.sync(() => {
        const text = file === 'ui.html' ? options.pages?.[at] : undefined;
        if (text === undefined) return null;
        const body = new TextEncoder().encode(text);
        return {
          body,
          size: body.byteLength,
          contentType: 'text/html; charset=utf-8',
          cacheControl: 'no-store',
        };
      }),
    package: (_, asked) => Effect.succeed(`/cache/packages/${asked.hash}`),
    prune: () => Effect.succeed([]),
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
    Layer.succeed(Cloud, cloud),
    Layer.succeed(Control, control),
    Layer.succeed(Server, listening),
    Layer.succeed(Cloudflared, cloudflared),
    Layer.succeed(Plugins, plugins),
    Layer.succeed(Registry, registry),
    Layer.succeed(Computer, computer),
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
    running: () => [...running.keys()].sort(),
    server: () => server,
    answers: () => answers,
    computer: () => ({ socket: computerAt, answers: computerAnswers }),
    setLocals: (next: Listings) => SubscriptionRef.set(locals, next),
    reserved: () => reserved.at(-1) ?? null,
    host: () => host,
    hostPort: () => hostPort,
    token: (key: string) => tokens.get(key) ?? null,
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

type SettingsGiven = Partial<Omit<Settings, 'tunnel'>> & {
  readonly tunnel?: Partial<Settings['tunnel']>;
};

export const inputOf = (settings: SettingsGiven = {}): Input => ({
  connection: {
    name: 'main',
    computerName: 'Ada-MacBook',
    cloud: 'https://connect.test',
    version: '1.0.0',
  },
  settings: {
    heartbeatEvery: 20,
    firstRetryAfter: 10,
    ...settings,
    tunnel: {
      port: 0,
      origins: [],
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
    const running = yield* Runtime.scoped(Connect, {
      input: inputOf(settings),
      layer: host.layer,
    });
    const now = () => running.root;
    const stopped = running.changes.pipe(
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
