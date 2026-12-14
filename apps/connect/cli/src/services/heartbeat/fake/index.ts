import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import {
  type PluginRun,
  type Report,
} from '@kestack/connect-cloud-contract/heartbeat';
import { Runner } from '@kestack/connect-plugin-contract/shared';
import { Heartbeat, type ReportAnswer } from '../contract/index.js';

const Listed = Schema.Struct({
  plugin: Schema.String,
  runner: Runner,
  on: Schema.Boolean,
  running: Schema.Boolean,
});

export const HeartbeatState = Schema.Struct({
  online: Schema.Boolean,
  expiring: Schema.Boolean,
  removed: Schema.Boolean,
  outdated: Schema.Boolean,
  plugins: Schema.Array(Listed),
  reports: Schema.Finite,
  last: Schema.NullOr(
    Schema.Struct({
      name: Schema.String,
      version: Schema.String,
      url: Schema.NullOr(Schema.String),
      answer: Schema.String,
    }),
  ),
});

const runsOf = (
  state: HeartbeatState,
  reports: number,
): ReadonlyArray<PluginRun> =>
  state.plugins.map((listed) => ({
    plugin: listed.plugin,
    source: {
      _tag: 'GitHub',
      owner: 'kestack',
      repo: 'plugins',
      plugin: listed.plugin,
    },
    official: false,
    on: listed.on,
    running: listed.running,
    runner: listed.runner,
    credential: `fake.${listed.plugin}.${reports}`,
  }));

const answerOf = (state: HeartbeatState, reports: number): ReportAnswer => {
  if (!state.online)
    return { _tag: 'Unsent', problem: 'Cloud could not be reached' };
  if (state.outdated)
    return {
      _tag: 'Outdated',
      line: 'This CLI is too old for Cloud; update it with npm i -g @kestack/connect',
    };
  if (state.removed) return { _tag: 'Removed' };
  if (state.expiring) return { _tag: 'SignedOut' };
  return { _tag: 'Answered', plugins: runsOf(state, reports) };
};

const OF_PLUGIN = Schema.Struct({ plugin: Schema.String });

type State = SubscriptionRef.SubscriptionRef<HeartbeatState>;

const withListed = (
  state: State,
  plugin: string,
  change: (listed: typeof Listed.Type) => typeof Listed.Type,
) =>
  Effect.flatMap(SubscriptionRef.get(state), (now) =>
    now.plugins.some((each) => each.plugin === plugin)
      ? SubscriptionRef.set(state, {
          ...now,
          plugins: now.plugins.map((each) =>
            each.plugin === plugin ? change(each) : each,
          ),
        })
      : Effect.fail(`${plugin} is not on the Plugin list`),
  );

const set = (change: Partial<HeartbeatState>) => (_: unknown, state: State) =>
  SubscriptionRef.update(state, (now) => ({ ...now, ...change }));

const lastOf = (report: Report, answer: ReportAnswer) => ({
  name: report.name,
  version: report.version,
  url: report.url,
  answer: answer._tag,
});

export const heartbeat = Fake.make({
  name: 'heartbeat',
  state: HeartbeatState,
  initial: {
    online: true,
    expiring: false,
    removed: false,
    outdated: false,
    plugins: [
      { plugin: 'echo', runner: 'process', on: true, running: true },
      { plugin: 'notes', runner: 'process', on: false, running: true },
    ],
    reports: 0,
    last: null,
  },
  controls: {
    TurnOn: Fake.control(
      HeartbeatState,
      Schema.Struct({ plugin: Schema.String, runner: Runner }),
      ({ plugin, runner }, state) =>
        withListed(state, plugin, (listed) => ({
          ...listed,
          runner,
          on: true,
        })),
    ),
    TurnOff: Fake.control(HeartbeatState, OF_PLUGIN, ({ plugin }, state) =>
      withListed(state, plugin, (listed) => ({ ...listed, on: false })),
    ),
    Stop: Fake.control(HeartbeatState, OF_PLUGIN, ({ plugin }, state) =>
      withListed(state, plugin, (listed) => ({ ...listed, running: false })),
    ),
    Start: Fake.control(HeartbeatState, OF_PLUGIN, ({ plugin }, state) =>
      withListed(state, plugin, (listed) => ({ ...listed, running: true })),
    ),
    GoOffline: Fake.control(
      HeartbeatState,
      Schema.Struct({}),
      set({ online: false }),
    ),
    ComeOnline: Fake.control(
      HeartbeatState,
      Schema.Struct({}),
      set({ online: true }),
    ),
    ExpireSignIn: Fake.control(
      HeartbeatState,
      Schema.Struct({}),
      set({ expiring: true }),
    ),
    RemoveConnection: Fake.control(
      HeartbeatState,
      Schema.Struct({}),
      set({ removed: true }),
    ),
    RequireNewerCli: Fake.control(
      HeartbeatState,
      Schema.Struct({}),
      set({ outdated: true }),
    ),
  },
  layer: (state) =>
    Layer.succeed(
      Heartbeat,
      Heartbeat.of({
        report: (report) =>
          SubscriptionRef.modify(state, (now) => {
            const reports = now.reports + 1;
            const answer = answerOf(now, reports);
            return [
              answer,
              {
                ...now,
                expiring: answer._tag === 'SignedOut' ? false : now.expiring,
                reports,
                last: lastOf(report, answer),
              },
            ];
          }),
        remove: () =>
          SubscriptionRef.update(state, (now) => ({ ...now, removed: true })),
      }),
    ),
});

export type HeartbeatState = typeof HeartbeatState.Type;
