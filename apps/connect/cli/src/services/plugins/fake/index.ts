import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Runner } from '../../../server/rpc/heartbeat/contract/index.js';
import {
  type HostAnswers,
  Plugins,
  type PluginRunner,
  type RunnerStart,
} from '../contract/index.js';

const Running = Schema.Struct({
  plugin: Schema.String,
  runner: Runner,
  port: Schema.Finite,
});

export const PluginsState = Schema.Struct({
  host: Schema.NullOr(Schema.Finite),
  running: Schema.Array(Running),
  failing: Schema.Array(Schema.String),
  dockerDown: Schema.Boolean,
  starts: Schema.Finite,
});

const PLUGIN = Schema.Struct({ plugin: Schema.String });

const FAKE_HOST_PORT = 4343;

const FIRST_PORT = 41000;

const pluginOf = (start: RunnerStart) => start.id.split('/').at(-1) ?? '';

const isRunning = (now: PluginsState, plugin: string) =>
  now.running.some((each) => each.plugin === plugin);

const set =
  (change: Partial<PluginsState>) =>
  (_: unknown, state: SubscriptionRef.SubscriptionRef<PluginsState>) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...change }));

const runnerOf = (
  state: SubscriptionRef.SubscriptionRef<PluginsState>,
  kind: Runner,
  host: () => HostAnswers | null,
): PluginRunner => ({
  available: Effect.map(SubscriptionRef.get(state), (now) =>
    kind === 'docker' && now.dockerDown
      ? { _tag: 'Unavailable', why: 'Docker is not available' }
      : { _tag: 'Available' },
  ),
  start: (start) =>
    Effect.gen(function* () {
      const plugin = pluginOf(start);
      yield* Effect.acquireRelease(
        SubscriptionRef.update(state, (now) => ({
          ...now,
          starts: now.starts + 1,
          running: [
            ...now.running.filter((each) => each.plugin !== plugin),
            { plugin, runner: kind, port: start.port },
          ],
        })),
        () =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            running: now.running.filter((each) => each.plugin !== plugin),
          })),
      );
      const failing = (yield* SubscriptionRef.get(state)).failing.includes(
        plugin,
      );
      const tell = host();
      if (tell !== null)
        yield* Effect.forkScoped(
          Effect.gen(function* () {
            yield* tell.setStatus(start.token, {
              _tag: 'Line',
              text: 'opening its database',
              kind: 'success',
            });
            yield* tell.setStatus(
              start.token,
              failing
                ? {
                    _tag: 'Failed',
                    why: `${plugin} could not open its database`,
                  }
                : { _tag: 'Ready' },
            );
          }).pipe(Effect.ignore),
        );
      const exited = SubscriptionRef.changes(state).pipe(
        Stream.filter((now) => !isRunning(now, plugin)),
        Stream.runHead,
        Effect.as({ code: 1, log: [`${plugin} crashed`] }),
      );
      return {
        exited,
        tail: Effect.succeed([]),
        stop: SubscriptionRef.update(state, (now) => ({
          ...now,
          running: now.running.filter((each) => each.plugin !== plugin),
        })),
      };
    }),
});

export const plugins = Fake.make({
  name: 'plugins',
  state: PluginsState,
  initial: {
    host: null,
    running: [],
    failing: [],
    dockerDown: false,
    starts: 0,
  },
  controls: {
    Crash: Fake.control(PluginsState, PLUGIN, ({ plugin }, state) =>
      Effect.flatMap(SubscriptionRef.get(state), (now) =>
        isRunning(now, plugin)
          ? SubscriptionRef.set(state, {
              ...now,
              running: now.running.filter((each) => each.plugin !== plugin),
            })
          : Effect.fail(`${plugin} is not running`),
      ),
    ),
    FailStarts: Fake.control(PluginsState, PLUGIN, ({ plugin }, state) =>
      SubscriptionRef.update(state, (now) => ({
        ...now,
        failing: [...now.failing.filter((each) => each !== plugin), plugin],
      })),
    ),
    FixStarts: Fake.control(PluginsState, PLUGIN, ({ plugin }, state) =>
      SubscriptionRef.update(state, (now) => ({
        ...now,
        failing: now.failing.filter((each) => each !== plugin),
      })),
    ),
    StopDocker: Fake.control(
      PluginsState,
      Schema.Struct({}),
      set({ dockerDown: true }),
    ),
    StartDocker: Fake.control(
      PluginsState,
      Schema.Struct({}),
      set({ dockerDown: false }),
    ),
  },
  layer: (state) => {
    let answers: HostAnswers | null = null;
    let ports = FIRST_PORT;
    return Layer.succeed(
      Plugins,
      Plugins.of({
        version: ({ version }) =>
          Effect.succeed({
            file: `/fake/cache/packages/${version.hash}/server.mjs`,
            uses: [],
          }),
        moveDefaults: () => Effect.succeed({ moved: [], left: [] }),
        begin: () => Effect.succeed({ previous: null, setAside: [] }),
        runner: (kind) => runnerOf(state, kind, () => answers),
        port: Effect.sync(() => ports++),
        host: (given) =>
          Effect.acquireRelease(
            Effect.andThen(
              Effect.sync(() => {
                answers = given;
              }),
              SubscriptionRef.update(state, (now) => ({
                ...now,
                host: FAKE_HOST_PORT,
              })),
            ),
            () =>
              Effect.andThen(
                Effect.sync(() => {
                  answers = null;
                }),
                SubscriptionRef.update(state, (now) => ({
                  ...now,
                  host: null,
                })),
              ),
          ).pipe(Effect.as(FAKE_HOST_PORT)),
      }),
    );
  },
});

export type PluginsState = typeof PluginsState.Type;
