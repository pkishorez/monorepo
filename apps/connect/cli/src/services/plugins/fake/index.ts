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
  instance: Schema.String,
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

const INSTANCE = Schema.Struct({
  instance: Schema.String.annotate({ description: 'plugin/name' }),
});

const FAKE_HOST_PORT = 4343;

const FIRST_PORT = 41000;

const instanceOf = (start: RunnerStart) =>
  start.id.split('/').slice(-2).join('/');

const isRunning = (now: PluginsState, instance: string) =>
  now.running.some((each) => each.instance === instance);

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
      const instance = instanceOf(start);
      yield* Effect.acquireRelease(
        SubscriptionRef.update(state, (now) => ({
          ...now,
          starts: now.starts + 1,
          running: [
            ...now.running.filter((each) => each.instance !== instance),
            { instance, runner: kind, port: start.port },
          ],
        })),
        () =>
          SubscriptionRef.update(state, (now) => ({
            ...now,
            running: now.running.filter((each) => each.instance !== instance),
          })),
      );
      const failing = (yield* SubscriptionRef.get(state)).failing.includes(
        instance,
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
                    why: `${instance} could not open its database`,
                  }
                : { _tag: 'Ready' },
            );
          }).pipe(Effect.ignore),
        );
      const exited = SubscriptionRef.changes(state).pipe(
        Stream.filter((now) => !isRunning(now, instance)),
        Stream.runHead,
        Effect.as({ code: 1, log: [`${instance} crashed`] }),
      );
      return {
        exited,
        tail: Effect.succeed([]),
        stop: SubscriptionRef.update(state, (now) => ({
          ...now,
          running: now.running.filter((each) => each.instance !== instance),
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
    Crash: Fake.control(PluginsState, INSTANCE, ({ instance }, state) =>
      Effect.flatMap(SubscriptionRef.get(state), (now) =>
        isRunning(now, instance)
          ? SubscriptionRef.set(state, {
              ...now,
              running: now.running.filter((each) => each.instance !== instance),
            })
          : Effect.fail(`${instance} is not running`),
      ),
    ),
    FailStarts: Fake.control(PluginsState, INSTANCE, ({ instance }, state) =>
      SubscriptionRef.update(state, (now) => ({
        ...now,
        failing: [...now.failing.filter((each) => each !== instance), instance],
      })),
    ),
    FixStarts: Fake.control(PluginsState, INSTANCE, ({ instance }, state) =>
      SubscriptionRef.update(state, (now) => ({
        ...now,
        failing: now.failing.filter((each) => each !== instance),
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
        release: ({ release }) =>
          Effect.succeed({
            file: `/fake/cache/packages/${release.hash}/server.mjs`,
            uses: [],
          }),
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
