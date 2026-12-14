import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Runner as Kind } from '@kestack/connect-plugin-contract/shared';
import {
  type HostAnswers,
  type PluginRunner,
  Runner,
  type RunnerStart,
} from '../contract/index.js';

const Running = Schema.Struct({
  plugin: Schema.String,
  runner: Kind,
  port: Schema.Finite,
});

const Ran = Schema.Struct({
  last: Schema.NullOr(Schema.String),
  tables: Schema.Array(Schema.String),
});

export const RunnerState = Schema.Struct({
  host: Schema.NullOr(Schema.Finite),
  running: Schema.Array(Running),
  failing: Schema.Array(Schema.String),
  missing: Schema.Record(Schema.String, Schema.String),
  dockerDown: Schema.Boolean,
  starts: Schema.Finite,
  ran: Schema.Record(Schema.String, Ran),
});

const pluginOfFolder = (folder: string) => folder.split('/').at(-1) ?? '';

const NEVER_RAN = { last: null, tables: [] };

const PLUGIN = Schema.Struct({ plugin: Schema.String });

const FAKE_HOST_PORT = 4343;

const FIRST_PORT = 41000;

const pluginOf = (start: RunnerStart) => start.id.split('/').at(-1) ?? '';

const isRunning = (now: RunnerState, plugin: string) =>
  now.running.some((each) => each.plugin === plugin);

const set =
  (change: Partial<RunnerState>) =>
  (_: unknown, state: SubscriptionRef.SubscriptionRef<RunnerState>) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...change }));

const runnerOf = (
  state: SubscriptionRef.SubscriptionRef<RunnerState>,
  kind: Kind,
  host: () => HostAnswers | null,
): PluginRunner => ({
  available: Effect.map(SubscriptionRef.get(state), (now) =>
    kind === 'docker' && now.dockerDown
      ? { _tag: 'Unavailable', why: 'Docker is not available' }
      : { _tag: 'Available' },
  ),
  checks: (file) =>
    Effect.map(SubscriptionRef.get(state), ({ missing }) =>
      Object.entries(missing)
        .filter(([plugin]) => file.includes(`/${plugin}/`))
        .map(([, why]) => why),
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

export const runner = Fake.make({
  name: 'runner',
  state: RunnerState,
  initial: {
    host: null,
    running: [],
    failing: [],
    missing: {},
    dockerDown: false,
    starts: 0,
    ran: {},
  },
  controls: {
    Crash: Fake.control(RunnerState, PLUGIN, ({ plugin }, state) =>
      Effect.flatMap(SubscriptionRef.get(state), (now) =>
        isRunning(now, plugin)
          ? SubscriptionRef.set(state, {
              ...now,
              running: now.running.filter((each) => each.plugin !== plugin),
            })
          : Effect.fail(`${plugin} is not running`),
      ),
    ),
    FailStarts: Fake.control(RunnerState, PLUGIN, ({ plugin }, state) =>
      SubscriptionRef.update(state, (now) => ({
        ...now,
        failing: [...now.failing.filter((each) => each !== plugin), plugin],
      })),
    ),
    FixStarts: Fake.control(RunnerState, PLUGIN, ({ plugin }, state) =>
      SubscriptionRef.update(state, (now) => ({
        ...now,
        failing: now.failing.filter((each) => each !== plugin),
      })),
    ),
    MissSetup: Fake.control(
      RunnerState,
      Schema.Struct({ plugin: Schema.String, why: Schema.String }),
      ({ plugin, why }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          missing: { ...now.missing, [plugin]: why },
        })),
    ),
    FixSetup: Fake.control(RunnerState, PLUGIN, ({ plugin }, state) =>
      SubscriptionRef.update(state, (now) => ({
        ...now,
        missing: Object.fromEntries(
          Object.entries(now.missing).filter(([each]) => each !== plugin),
        ),
      })),
    ),
    StopDocker: Fake.control(
      RunnerState,
      Schema.Struct({}),
      set({ dockerDown: true }),
    ),
    StartDocker: Fake.control(
      RunnerState,
      Schema.Struct({}),
      set({ dockerDown: false }),
    ),
  },
  layer: (state) => {
    let answers: HostAnswers | null = null;
    let ports = FIRST_PORT;
    return Layer.succeed(
      Runner,
      Runner.of({
        moveDefaults: () =>
          Effect.succeed({ moved: [], left: [], packages: [] }),
        take: ({ from }) => Effect.succeed(from),
        check: ({ home, tables }) =>
          Effect.map(SubscriptionRef.get(state), (now) => {
            const ran = now.ran[pluginOfFolder(home.folder)] ?? NEVER_RAN;
            return {
              last: ran.last,
              breaks: ran.tables
                .filter((kept) => tables !== kept)
                .map((kept) => `table ${kept} would change`),
            };
          }),
        begin: ({ home, version, tables, fresh }) =>
          SubscriptionRef.modify(state, (now) => {
            const plugin = pluginOfFolder(home.folder);
            const ran = now.ran[plugin] ?? NEVER_RAN;
            const setAside =
              fresh && ran.last !== version && ran.last !== null
                ? [`plugin.${ran.last}.db`]
                : [];
            const kept = setAside.length > 0 ? [] : ran.tables;
            return [
              { previous: ran.last, setAside },
              {
                ...now,
                ran: {
                  ...now.ran,
                  [plugin]: {
                    last: version,
                    tables:
                      tables === null || kept.includes(tables)
                        ? kept
                        : [...kept, tables],
                  },
                },
              },
            ];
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

export type RunnerState = typeof RunnerState.Type;
