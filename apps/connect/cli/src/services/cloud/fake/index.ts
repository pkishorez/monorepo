import { createHash } from 'node:crypto';
import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import {
  type Instance,
  type ListedComputer,
  type Report,
  Runner,
} from '../../../server/rpc/heartbeat/contract/index.js';
import { statusOf } from '@kestack/connect-plugin';
import { Cloud, type ReportAnswer } from '../contract/index.js';

const Plugin = Schema.Struct({
  name: Schema.String,
  release: Schema.Finite,
  minConnect: Schema.String,
});

const Added = Schema.Struct({
  plugin: Schema.String,
  name: Schema.String,
  runner: Runner,
  running: Schema.Boolean,
});

export const CloudState = Schema.Struct({
  online: Schema.Boolean,
  expiring: Schema.Boolean,
  removed: Schema.Boolean,
  outdated: Schema.Boolean,
  plugins: Schema.Array(Plugin),
  instances: Schema.Array(Added),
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

export const hashOf = (name: string, release: number) =>
  createHash('sha256').update(`${name}@${release}`).digest('hex');

const instancesOf = (state: CloudState): ReadonlyArray<Instance> =>
  state.instances.flatMap((added) => {
    const plugin = state.plugins.find((each) => each.name === added.plugin);
    if (plugin === undefined) return [];
    const hash = hashOf(plugin.name, plugin.release);
    return [
      {
        ...added,
        release: {
          hash,
          url: `https://releases.fake/${plugin.name}/${hash}.mjs`,
          minConnect: plugin.minConnect,
        },
      },
    ];
  });

const listedOf = (
  report: Report,
  instances: ReadonlyArray<Instance>,
  at: number,
): ListedComputer => ({
  id: report.id,
  name: report.name,
  url: report.url,
  key: report.key,
  lastSeen: at,
  reachable: report.url !== null,
  instances: instances.map(({ plugin, name, release }) => ({
    plugin,
    name,
    hash: release.hash,
    about: `The fake ${plugin} Plugin.`,
    mcp: true,
    status: statusOf(report.statuses, plugin, name),
  })),
});

const answerOf = (
  state: CloudState,
  report: Report,
  at: number,
): ReportAnswer => {
  if (!state.online)
    return { _tag: 'Unsent', problem: 'Connect Cloud could not be reached' };
  if (state.outdated)
    return {
      _tag: 'Outdated',
      line: 'This ke-connect is too old for Connect Cloud; update it with npm i -g @kestack/connect',
    };
  if (state.removed) return { _tag: 'Removed' };
  if (state.expiring) return { _tag: 'SignedOut' };
  const instances = instancesOf(state);
  return {
    _tag: 'Answered',
    instances,
    computers: [listedOf(report, instances, at)],
  };
};

const OF_INSTANCE = Schema.Struct({
  plugin: Schema.String,
  name: Schema.String,
});

const OF_PLUGIN = Schema.Struct({ plugin: Schema.String });

type State = SubscriptionRef.SubscriptionRef<CloudState>;

const sameInstance =
  (plugin: string, name: string) => (added: typeof Added.Type) =>
    added.plugin === plugin && added.name === name;

const withInstance = (
  state: State,
  plugin: string,
  name: string,
  change: (added: typeof Added.Type) => typeof Added.Type | null,
) =>
  Effect.flatMap(SubscriptionRef.get(state), (now) => {
    const found = now.instances.find(sameInstance(plugin, name));
    if (found === undefined)
      return Effect.fail(`Connect Cloud has no Instance ${plugin}/${name}`);
    const next = change(found);
    const others = now.instances.filter(
      (each) => !sameInstance(plugin, name)(each),
    );
    return SubscriptionRef.set(state, {
      ...now,
      instances: next === null ? others : [...others, next],
    });
  });

const withPlugin = (
  state: State,
  name: string,
  change: (plugin: typeof Plugin.Type) => typeof Plugin.Type,
) =>
  Effect.flatMap(SubscriptionRef.get(state), (now) =>
    now.plugins.some((each) => each.name === name)
      ? SubscriptionRef.set(state, {
          ...now,
          plugins: now.plugins.map((each) =>
            each.name === name ? change(each) : each,
          ),
        })
      : Effect.fail(`Connect Cloud has no Plugin ${name}`),
  );

const set = (change: Partial<CloudState>) => (_: unknown, state: State) =>
  SubscriptionRef.update(state, (now) => ({ ...now, ...change }));

export const cloud = Fake.make({
  name: 'cloud',
  state: CloudState,
  initial: {
    online: true,
    expiring: false,
    removed: false,
    outdated: false,
    plugins: [
      { name: 'echo', release: 1, minConnect: '0.0.0' },
      { name: 'notes', release: 1, minConnect: '0.0.0' },
    ],
    instances: [
      { plugin: 'echo', name: 'default', runner: 'process', running: true },
    ],
    reports: 0,
    last: null,
  },
  controls: {
    AddInstance: Fake.control(
      CloudState,
      Schema.Struct({
        plugin: Schema.String,
        name: Schema.String,
        runner: Runner,
      }),
      ({ plugin, name, runner }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          instances: [
            ...now.instances.filter(
              (each) => !sameInstance(plugin, name)(each),
            ),
            { plugin, name, runner, running: true },
          ],
        })),
    ),
    DeleteInstance: Fake.control(
      CloudState,
      OF_INSTANCE,
      ({ plugin, name }, state) =>
        withInstance(state, plugin, name, () => null),
    ),
    StopInstance: Fake.control(
      CloudState,
      OF_INSTANCE,
      ({ plugin, name }, state) =>
        withInstance(state, plugin, name, (added) => ({
          ...added,
          running: false,
        })),
    ),
    StartInstance: Fake.control(
      CloudState,
      OF_INSTANCE,
      ({ plugin, name }, state) =>
        withInstance(state, plugin, name, (added) => ({
          ...added,
          running: true,
        })),
    ),
    PublishRelease: Fake.control(CloudState, OF_PLUGIN, ({ plugin }, state) =>
      withPlugin(state, plugin, (found) => ({
        ...found,
        release: found.release + 1,
      })),
    ),
    NeedNewerConnect: Fake.control(CloudState, OF_PLUGIN, ({ plugin }, state) =>
      withPlugin(state, plugin, (found) => ({
        ...found,
        release: found.release + 1,
        minConnect: '99.0.0',
      })),
    ),
    GoOffline: Fake.control(
      CloudState,
      Schema.Struct({}),
      set({ online: false }),
    ),
    ComeOnline: Fake.control(
      CloudState,
      Schema.Struct({}),
      set({ online: true }),
    ),
    ExpireSignIn: Fake.control(
      CloudState,
      Schema.Struct({}),
      set({ expiring: true }),
    ),
    RemoveConnection: Fake.control(
      CloudState,
      Schema.Struct({}),
      set({ removed: true }),
    ),
    RequireNewerConnect: Fake.control(
      CloudState,
      Schema.Struct({}),
      set({ outdated: true }),
    ),
  },
  layer: (state) =>
    Layer.succeed(
      Cloud,
      Cloud.of({
        report: (report) =>
          SubscriptionRef.modify(state, (now) => {
            const answer = answerOf(now, report, Date.now());
            return [
              answer,
              {
                ...now,
                expiring: answer._tag === 'SignedOut' ? false : now.expiring,
                reports: now.reports + 1,
                last: {
                  name: report.name,
                  version: report.version,
                  url: report.url,
                  answer: answer._tag,
                },
              },
            ];
          }),
        remove: () =>
          SubscriptionRef.update(state, (now) => ({ ...now, removed: true })),
      }),
    ),
});

export type CloudState = typeof CloudState.Type;
