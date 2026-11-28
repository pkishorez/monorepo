import {
  Cause,
  Clock,
  Duration,
  Effect,
  Fiber,
  Layer,
  Option,
  Queue,
  type Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import type { RpcClient } from 'effect/rpc';
import type { Principal } from '@kestack/auth-toolkit';
import { fakeSignIn } from '@kestack/auth-toolkit/fake';
import { ComputerApi, NoSuchPlugin } from '@kestack/connect/computer';
import {
  type AnyPluginServer,
  type Directory,
  directoryFrom,
} from '@kestack/connect/plugin';
import { inTab } from '@kestack/connect/plugin/tab';
import { client as inProcess } from '@kestack/rpc-toolkit/rpc/in-process';
import {
  type Answer,
  type EnabledPlugins,
  type ListedComputer,
  type PluginStatus,
  type PluginStatuses,
  type Report,
  sameComputers,
} from '@kestack/connect/heartbeat';
import type { FakeComputer } from './computers.ts';

export type Reporter = (report: Report) => Effect.Effect<Answer>;

export interface RunnerOptions {
  readonly reporter: (
    signIn: Principal,
  ) => Effect.Effect<Reporter, never, Scope.Scope>;
  readonly servers: Readonly<Record<string, AnyPluginServer>>;
}

interface Running {
  readonly hash: string;
  readonly protocol: Layer.Layer<RpcClient.Protocol>;
}

export interface Runner {
  readonly computer: Layer.Layer<RpcClient.Protocol>;
  readonly plugins: SubscriptionRef.SubscriptionRef<
    ReadonlyMap<string, Running>
  >;
}

const BEAT = Duration.seconds(5);
const LOG_LINES = 200;
const VERSION = '0.0.0-fake';
const KEY = 'fake-key';

export const addressOf = (computer: FakeComputer) =>
  `https://${computer.id}.computers.fake`;

export const directoryOf = (
  computer: FakeComputer,
  statuses: PluginStatuses,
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

export const runner = (computer: FakeComputer, options: RunnerOptions) =>
  Effect.gen(function* () {
    const scope = yield* Effect.scope;
    const statuses = yield* SubscriptionRef.make<PluginStatuses>({});
    const plugins = yield* SubscriptionRef.make<ReadonlyMap<string, Running>>(
      new Map(),
    );
    const directory = yield* SubscriptionRef.make<Directory>({
      computers: [],
    });
    let listed: ReadonlyArray<ListedComputer> = [];
    const nudges = yield* Queue.sliding<void>(1);
    const logs = new Map<string, ReadonlyArray<string>>();
    const lives = new Map<
      string,
      { readonly hash: string; readonly fiber: Fiber.Fiber<void> }
    >();

    const log = (name: string, line: string) =>
      logs.set(
        name,
        [...(logs.get(name) ?? []), `${clockTime()} ${line}`].slice(-LOG_LINES),
      );

    const setStatus = (name: string, status: PluginStatus | null) =>
      SubscriptionRef.update(statuses, (now) => {
        const { [name]: _, ...rest } = now;
        return status === null ? rest : { ...rest, [name]: status };
      });

    const setRunning = (name: string, running: Running | null) =>
      SubscriptionRef.update(plugins, (now) => {
        const next = new Map(now);
        if (running === null) next.delete(name);
        else next.set(name, running);
        return next;
      });

    const life = (name: string, hash: string) =>
      Effect.gen(function* () {
        const server = options.servers[name];
        yield* setStatus(name, { state: 'Downloading', detail: null });
        log(name, `Downloading ${name} ${hash.slice(0, 12)}`);
        if (server === undefined)
          return yield* Effect.fail(`This tab has no ${name} Plugin Server`);
        yield* setStatus(name, { state: 'Starting', detail: null });
        log(name, `Starting ${name}`);
        const protocol = yield* inTab(server, {
          database: `connect-fake:${computer.id}:${name}`,
          onStep: (step) => {
            log(name, step);
            Effect.runFork(
              setStatus(name, { state: 'Starting', detail: step }),
            );
          },
          host: {
            self: {
              computer: { id: computer.id, name: computer.name },
              plugin: { name, hash },
            },
            directory: SubscriptionRef.changes(directory).pipe(Stream.changes),
          },
        }).pipe(
          Effect.mapError((error) =>
            typeof error === 'object' && error !== null && 'why' in error
              ? String(error.why)
              : String(error),
          ),
        );
        yield* setRunning(name, { hash, protocol });
        yield* setStatus(name, { state: 'Ready', detail: null });
        log(name, `${name} is ready`);
        return yield* Effect.never;
      }).pipe(
        Effect.scoped,
        Effect.catchCause((cause) => {
          if (Cause.hasInterruptsOnly(cause)) return Effect.void;
          const why = String(Cause.squash(cause));
          log(name, `Failed: ${why}`);
          return setStatus(name, { state: 'Failed', detail: why });
        }),
        Effect.ensuring(setRunning(name, null)),
      );

    const start = (name: string, hash: string) =>
      Effect.gen(function* () {
        const fiber = yield* Effect.forkIn(life(name, hash), scope);
        lives.set(name, { hash, fiber });
      });

    const stop = (name: string) =>
      Effect.gen(function* () {
        const held = lives.get(name);
        lives.delete(name);
        if (held !== undefined) yield* Fiber.interrupt(held.fiber);
      });

    const follow = (enabled: EnabledPlugins) =>
      Effect.gen(function* () {
        for (const [name, held] of Array.from(lives)) {
          if (enabled[name]?.hash === held.hash) continue;
          yield* stop(name);
          yield* setStatus(name, null);
          log(name, `Stopped ${name}`);
        }
        for (const [name, release] of Object.entries(enabled))
          if (!lives.has(name)) yield* start(name, release.hash);
      });

    const signIn = fakeSignIn(computer.email, `fake-sign-in-${computer.id}`);
    if (signIn !== null) {
      const report = yield* options.reporter(signIn);
      const beat = Effect.gen(function* () {
        const reported = yield* SubscriptionRef.get(statuses);
        const answer = yield* report({
          id: computer.id,
          name: computer.name,
          version: VERSION,
          url: addressOf(computer),
          key: KEY,
          statuses: reported,
        });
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
        yield* follow(answer.plugins);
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

    const restart = (plugin: string) =>
      Effect.gen(function* () {
        const held = lives.get(plugin);
        if (held === undefined) return yield* new NoSuchPlugin({ plugin });
        log(plugin, `Restarting ${plugin}`);
        yield* stop(plugin);
        yield* start(plugin, held.hash);
      });

    const handlers = ComputerApi.toLayer({
      ReportNow: () => Effect.asVoid(Queue.offer(nudges, undefined)),
      Statuses: () => SubscriptionRef.changes(statuses),
      Log: ({ plugin }) => {
        const lines = logs.get(plugin);
        return lines === undefined
          ? Effect.fail(new NoSuchPlugin({ plugin }))
          : Effect.succeed(lines);
      },
      Restart: ({ plugin }) => restart(plugin),
    });

    return {
      computer: inProcess(ComputerApi, handlers),
      plugins,
    } satisfies Runner;
  });

export const runningOf = (
  runner: Runner,
  plugin: string,
  hash: string,
): Effect.Effect<Running> =>
  SubscriptionRef.changes(runner.plugins).pipe(
    Stream.map((now) => now.get(plugin)),
    Stream.filter(
      (running): running is Running =>
        running !== undefined && running.hash === hash,
    ),
    Stream.runHead,
    Effect.flatMap((found) =>
      Option.isSome(found) ? Effect.succeed(found.value) : Effect.never,
    ),
  );
