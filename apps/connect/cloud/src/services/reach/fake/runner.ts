import {
  Cause,
  Clock,
  Duration,
  Effect,
  Fiber,
  type Layer,
  Option,
  Queue,
  type Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import type { RpcClient } from 'effect/rpc';
import type { Principal } from '@kestack/auth-toolkit';
import { fakeSignIn } from '@kestack/auth-toolkit/fake';
import {
  ComputerApi,
  type CustomManifest,
  type CustomPlugin,
  customPlugin,
  NoSuchCustom,
  NoSuchInstance,
} from '@kestack/connect/computer';
import {
  type Answer,
  belowMinimum,
  type Instance,
  type InstanceStatuses,
  type ListedComputer,
  type PluginStatus,
  type Report,
  sameComputers,
} from '@kestack/connect/heartbeat';
import {
  type AnyPluginServer,
  assetsPath,
  type Directory,
  directoryFrom,
} from '@kestack/connect/plugin';
import { inTab } from '@kestack/connect/plugin/tab';
import { client as inProcess } from '@kestack/rpc-toolkit/rpc/in-process';
import type { InstanceRelease } from '../contract/index.ts';
import type { FakeComputer } from './computers.ts';

export interface FakeCloud {
  readonly report: (report: Report) => Effect.Effect<Answer>;
  readonly seed: (computer: string) => Effect.Effect<void>;
}

export interface FakeCustom {
  readonly manifest: CustomManifest;
  readonly server: AnyPluginServer;
  readonly html: string;
}

export interface RunnerOptions {
  readonly cloud: (
    signIn: Principal,
  ) => Effect.Effect<FakeCloud, never, Scope.Scope>;
  readonly servers: Readonly<Record<string, AnyPluginServer>>;
  readonly customs: ReadonlyArray<FakeCustom>;
}

interface Running {
  readonly hash: string;
  readonly protocol: Layer.Layer<RpcClient.Protocol>;
}

export interface Runner {
  readonly computer: Layer.Layer<RpcClient.Protocol>;
  readonly instances: SubscriptionRef.SubscriptionRef<
    ReadonlyMap<string, Running>
  >;
}

interface Life {
  readonly instance: Instance;
  readonly fiber: Fiber.Fiber<void>;
}

const BEAT = Duration.seconds(5);
const LOG_LINES = 200;
const VERSION = '0.0.6';
const KEY = 'fake-key';

const CUSTOM_INSTANCE = 'default';

export const hashOf = (text: string) => {
  const hex = Array.from(new TextEncoder().encode(text), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
  return `${hex}${'0'.repeat(64)}`.slice(0, 64);
};

const keyOf = (at: { readonly plugin: string; readonly name: string }) =>
  `${at.plugin}/${at.name}`;

const sameLife = (a: Instance, b: Instance) =>
  a.release.hash === b.release.hash &&
  a.runner === b.runner &&
  a.running === b.running;

export const addressOf = (computer: FakeComputer) =>
  `https://${computer.id}.computers.fake`;

export const databaseOf = (
  computer: FakeComputer,
  at: { readonly plugin: string; readonly name: string },
) => `connect-fake:${computer.id}:${at.plugin}:${at.name}`;

export const directoryOf = (
  computer: FakeComputer,
  statuses: InstanceStatuses,
  computers: ReadonlyArray<ListedComputer>,
  at: number,
): Directory =>
  directoryFrom({
    self: {
      id: computer.id,
      address: { url: addressOf(computer), key: KEY },
      statuses,
    },
    computers,
    answeredAt: at,
    at,
  });

const clockTime = () => new Date().toLocaleTimeString([], { hour12: false });

const whyOf = (error: unknown) =>
  typeof error === 'object' && error !== null && 'why' in error
    ? String(error.why)
    : String(error);

export const runner = (computer: FakeComputer, options: RunnerOptions) =>
  Effect.gen(function* () {
    const scope = yield* Effect.scope;
    const statuses = yield* SubscriptionRef.make<InstanceStatuses>({});
    const instances = yield* SubscriptionRef.make<ReadonlyMap<string, Running>>(
      new Map(),
    );
    const directory = yield* SubscriptionRef.make<Directory>({
      computers: [],
    });
    let listed: ReadonlyArray<ListedComputer> = [];
    const nudges = yield* Queue.sliding<void>(1);
    const logs = new Map<string, ReadonlyArray<string>>();
    const lives = new Map<string, Life>();

    const log = (key: string, line: string) =>
      logs.set(
        key,
        [...(logs.get(key) ?? []), `${clockTime()} ${line}`].slice(-LOG_LINES),
      );

    const setStatus = (
      at: { readonly plugin: string; readonly name: string },
      status: PluginStatus | null,
    ) =>
      SubscriptionRef.update(statuses, (now) => {
        const { [at.name]: _, ...others } = now[at.plugin] ?? {};
        const { [at.plugin]: __, ...rest } = now;
        const of = status === null ? others : { ...others, [at.name]: status };
        return Object.keys(of).length === 0
          ? rest
          : { ...rest, [at.plugin]: of };
      });

    const setRunning = (key: string, running: Running | null) =>
      SubscriptionRef.update(instances, (now) => {
        const next = new Map(now);
        if (running === null) next.delete(key);
        else next.set(key, running);
        return next;
      });

    const life = (instance: Instance) =>
      Effect.gen(function* () {
        const key = keyOf(instance);
        const { plugin, release } = instance;
        if (!instance.running) {
          log(key, `${key} is stopped`);
          yield* setStatus(instance, { _tag: 'Stopped' });
          return yield* Effect.never;
        }
        yield* setStatus(instance, { _tag: 'Preparing' });
        log(key, `Preparing ${key} ${release.hash.slice(0, 12)}`);
        if (belowMinimum(VERSION, release.minConnect))
          return yield* Effect.fail(
            `This Release needs ke-connect ${release.minConnect} or newer: run \`npm i -g @kestack/connect@latest\``,
          );
        if (instance.runner === 'docker' && !computer.docker)
          return yield* Effect.fail('Docker is not available');
        const server = options.servers[plugin];
        if (server === undefined)
          return yield* Effect.fail(`This tab has no ${plugin} Plugin Server`);
        yield* setStatus(instance, { _tag: 'Starting', line: null });
        log(key, `Starting ${key} as a ${instance.runner}`);
        const protocol = yield* inTab(server, {
          database: databaseOf(computer, instance),
          onStarting: (line) => {
            log(key, line);
            Effect.runFork(setStatus(instance, { _tag: 'Starting', line }));
          },
          directory: SubscriptionRef.changes(directory).pipe(Stream.changes),
          assets: assetsPath(computer.id, plugin, instance.name),
        }).pipe(Effect.mapError(whyOf));
        yield* setRunning(key, { hash: release.hash, protocol });
        yield* setStatus(instance, { _tag: 'Ready' });
        log(key, `${key} is ready`);
        return yield* Effect.never;
      }).pipe(
        Effect.scoped,
        Effect.catchCause((cause) => {
          if (Cause.hasInterruptsOnly(cause)) return Effect.void;
          const why = String(Cause.squash(cause));
          log(keyOf(instance), `Failed: ${why}`);
          return setStatus(instance, { _tag: 'Failed', why });
        }),
        Effect.ensuring(setRunning(keyOf(instance), null)),
      );

    const start = (instance: Instance) =>
      Effect.gen(function* () {
        const fiber = yield* Effect.forkIn(life(instance), scope);
        lives.set(keyOf(instance), { instance, fiber });
      });

    const stop = (key: string) =>
      Effect.gen(function* () {
        const held = lives.get(key);
        lives.delete(key);
        if (held !== undefined) yield* Fiber.interrupt(held.fiber);
      });

    const follow = (wanted: ReadonlyArray<Instance>) =>
      Effect.gen(function* () {
        const byKey = new Map(wanted.map((each) => [keyOf(each), each]));
        for (const [key, held] of Array.from(lives)) {
          const now = byKey.get(key);
          if (now !== undefined && sameLife(now, held.instance)) continue;
          yield* stop(key);
          if (now === undefined) {
            yield* setStatus(held.instance, null);
            log(key, `Deleted ${key}: its data stays on this Computer`);
          }
        }
        for (const instance of wanted)
          if (!lives.has(keyOf(instance))) yield* start(instance);
      });

    const signIn = fakeSignIn(computer.email, `fake-sign-in-${computer.id}`);
    if (signIn !== null) {
      const cloud = yield* options.cloud(signIn);
      let seeded = false;
      const beat = Effect.gen(function* () {
        const reported = yield* SubscriptionRef.get(statuses);
        const answer = yield* cloud.report({
          id: computer.id,
          name: computer.name,
          version: VERSION,
          url: addressOf(computer),
          key: KEY,
          statuses: reported,
        });
        if (!seeded) {
          seeded = true;
          yield* cloud.seed(computer.id);
          yield* Queue.offer(nudges, undefined);
        }
        if (!sameComputers(listed, answer.computers)) listed = answer.computers;
        yield* SubscriptionRef.set(
          directory,
          directoryOf(
            computer,
            reported,
            listed,
            yield* Clock.currentTimeMillis,
          ),
        );
        yield* follow(answer.instances);
      }).pipe(
        Effect.catchCause((cause) =>
          Effect.logWarning(
            `The fake computer ${computer.name} could not report: ${Cause.pretty(cause)}`,
          ),
        ),
      );
      yield* Effect.forkScoped(
        Effect.forever(
          beat.pipe(
            Effect.andThen(
              Effect.raceFirst(Effect.sleep(BEAT), Queue.take(nudges)),
            ),
          ),
        ),
      );
      yield* Effect.forkScoped(
        Stream.runForEach(
          SubscriptionRef.changes(statuses).pipe(Stream.drop(1)),
          () => Queue.offer(nudges, undefined),
        ),
      );
    }

    const customStatuses = yield* SubscriptionRef.make<
      Readonly<Record<string, PluginStatus>>
    >({});
    const customsListed = (
      statuses: Readonly<Record<string, PluginStatus>>,
    ): ReadonlyArray<CustomPlugin> =>
      options.customs.map(({ manifest, html }) => {
        const plugin = customPlugin(manifest.name);
        return {
          plugin,
          title: manifest.title,
          about: manifest.about,
          hash: hashOf(plugin),
          page: hashOf(html),
          status: statuses[plugin] ?? null,
        };
      });
    for (const custom of options.customs) {
      const plugin = customPlugin(custom.manifest.name);
      const at = { plugin, name: CUSTOM_INSTANCE };
      const setCustom = (status: PluginStatus) =>
        SubscriptionRef.update(customStatuses, (now) => ({
          ...now,
          [plugin]: status,
        }));
      yield* Effect.forkScoped(
        Effect.gen(function* () {
          yield* setCustom({ _tag: 'Starting', line: null });
          const protocol = yield* inTab(custom.server, {
            database: databaseOf(computer, at),
            wire: 'json',
            directory: SubscriptionRef.changes(directory).pipe(Stream.changes),
            assets: assetsPath(computer.id, plugin, CUSTOM_INSTANCE),
          }).pipe(Effect.mapError(whyOf));
          yield* setRunning(keyOf(at), { hash: hashOf(plugin), protocol });
          yield* setCustom({ _tag: 'Ready' });
          return yield* Effect.never;
        }).pipe(
          Effect.scoped,
          Effect.catchCause((cause) =>
            Cause.hasInterruptsOnly(cause)
              ? Effect.void
              : setCustom({ _tag: 'Failed', why: String(Cause.squash(cause)) }),
          ),
        ),
      );
    }

    const restart = (at: { readonly plugin: string; readonly name: string }) =>
      Effect.gen(function* () {
        const key = keyOf(at);
        const held = lives.get(key);
        if (held === undefined) return yield* new NoSuchInstance(at);
        log(key, `Restarting ${key}`);
        yield* stop(key);
        yield* start(held.instance);
      });

    const handlers = ComputerApi.toLayer({
      ReportNow: () => Effect.asVoid(Queue.offer(nudges, undefined)),
      Statuses: () => SubscriptionRef.changes(statuses),
      Log: (at) => {
        const lines = logs.get(keyOf(at));
        return lines === undefined
          ? Effect.fail(new NoSuchInstance(at))
          : Effect.succeed(lines);
      },
      Restart: (at) => restart(at),
      Customs: () =>
        SubscriptionRef.changes(customStatuses).pipe(Stream.map(customsListed)),
      CustomPage: ({ plugin }) => {
        const found = options.customs.find(
          ({ manifest }) => customPlugin(manifest.name) === plugin,
        );
        return found === undefined
          ? Effect.fail(new NoSuchCustom({ plugin }))
          : Effect.succeed({ html: found.html });
      },
    });

    return {
      computer: inProcess(ComputerApi, handlers),
      instances,
    } satisfies Runner;
  });

export const runningOf = (
  runner: Runner,
  at: InstanceRelease,
): Effect.Effect<Running> =>
  SubscriptionRef.changes(runner.instances).pipe(
    Stream.map((now) => now.get(keyOf(at))),
    Stream.filter(
      (running): running is Running =>
        running !== undefined && running.hash === at.hash,
    ),
    Stream.runHead,
    Effect.flatMap((found) =>
      Option.isSome(found) ? Effect.succeed(found.value) : Effect.never,
    ),
  );
