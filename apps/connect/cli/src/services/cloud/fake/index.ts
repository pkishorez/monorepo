import { createHash } from 'node:crypto';
import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import {
  type ListedComputer,
  type Plugin,
  type Report,
  Runner,
} from '../../../server/rpc/heartbeat/contract/index.js';
import {
  NotYours,
  UploadRefused,
} from '../../../server/rpc/upload/contract/index.js';
import { statusOf } from '@kestack/connect-plugin';
import { Cloud, type ReportAnswer } from '../contract/index.js';

const Catalogued = Schema.Struct({
  name: Schema.String,
  version: Schema.Finite,
  minCli: Schema.String,
});

const TurnedOn = Schema.Struct({
  plugin: Schema.String,
  runner: Runner,
  running: Schema.Boolean,
});

export const CloudState = Schema.Struct({
  online: Schema.Boolean,
  expiring: Schema.Boolean,
  removed: Schema.Boolean,
  outdated: Schema.Boolean,
  catalog: Schema.Array(Catalogued),
  plugins: Schema.Array(TurnedOn),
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

export const hashOf = (name: string, version: number) =>
  createHash('sha256').update(`${name}@${version}`).digest('hex');

const pluginsOf = (state: CloudState): ReadonlyArray<Plugin> =>
  state.plugins.flatMap((on) => {
    const found = state.catalog.find((each) => each.name === on.plugin);
    if (found === undefined) return [];
    const hash = hashOf(found.name, found.version);
    return [
      {
        ...on,
        version: {
          hash,
          url: `https://versions.fake/${found.name}/${hash}.mjs`,
          minCli: found.minCli,
          fresh: false,
        },
      },
    ];
  });

const listedOf = (
  report: Report,
  plugins: ReadonlyArray<Plugin>,
  at: number,
): ListedComputer => ({
  id: report.id,
  name: report.name,
  url: report.url,
  key: report.key,
  lastSeen: at,
  reachable: report.url !== null,
  plugins: plugins.map(({ plugin, version }) => ({
    plugin,
    hash: version.hash,
    about: `The fake ${plugin} Plugin.`,
    mcp: true,
    status: statusOf(report.statuses, plugin),
  })),
});

const answerOf = (
  state: CloudState,
  report: Report,
  at: number,
): ReportAnswer => {
  if (!state.online)
    return { _tag: 'Unsent', problem: 'Cloud could not be reached' };
  if (state.outdated)
    return {
      _tag: 'Outdated',
      line: 'This CLI is too old for Cloud; update it with npm i -g @kestack/connect',
    };
  if (state.removed) return { _tag: 'Removed' };
  if (state.expiring) return { _tag: 'SignedOut' };
  const plugins = pluginsOf(state);
  return {
    _tag: 'Answered',
    plugins,
    computers: [listedOf(report, plugins, at)],
  };
};

const OF_PLUGIN = Schema.Struct({ plugin: Schema.String });

type State = SubscriptionRef.SubscriptionRef<CloudState>;

const withTurnedOn = (
  state: State,
  plugin: string,
  change: (on: typeof TurnedOn.Type) => typeof TurnedOn.Type | null,
) =>
  Effect.flatMap(SubscriptionRef.get(state), (now) => {
    const found = now.plugins.find((each) => each.plugin === plugin);
    if (found === undefined)
      return Effect.fail(`Cloud runs no ${plugin} on this Computer`);
    const next = change(found);
    const others = now.plugins.filter((each) => each.plugin !== plugin);
    return SubscriptionRef.set(state, {
      ...now,
      plugins: next === null ? others : [...others, next],
    });
  });

const withCatalogued = (
  state: State,
  name: string,
  change: (found: typeof Catalogued.Type) => typeof Catalogued.Type,
) =>
  Effect.flatMap(SubscriptionRef.get(state), (now) =>
    now.catalog.some((each) => each.name === name)
      ? SubscriptionRef.set(state, {
          ...now,
          catalog: now.catalog.map((each) =>
            each.name === name ? change(each) : each,
          ),
        })
      : Effect.fail(`Cloud has no Plugin ${name}`),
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
    catalog: [
      { name: 'echo', version: 1, minCli: '0.0.0' },
      { name: 'notes', version: 1, minCli: '0.0.0' },
    ],
    plugins: [{ plugin: 'echo', runner: 'process', running: true }],
    reports: 0,
    last: null,
  },
  controls: {
    TurnOn: Fake.control(
      CloudState,
      Schema.Struct({ plugin: Schema.String, runner: Runner }),
      ({ plugin, runner }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          plugins: [
            ...now.plugins.filter((each) => each.plugin !== plugin),
            { plugin, runner, running: true },
          ],
        })),
    ),
    TurnOff: Fake.control(CloudState, OF_PLUGIN, ({ plugin }, state) =>
      withTurnedOn(state, plugin, () => null),
    ),
    Stop: Fake.control(CloudState, OF_PLUGIN, ({ plugin }, state) =>
      withTurnedOn(state, plugin, (on) => ({ ...on, running: false })),
    ),
    Start: Fake.control(CloudState, OF_PLUGIN, ({ plugin }, state) =>
      withTurnedOn(state, plugin, (on) => ({ ...on, running: true })),
    ),
    AddVersion: Fake.control(CloudState, OF_PLUGIN, ({ plugin }, state) =>
      withCatalogued(state, plugin, (found) => ({
        ...found,
        version: found.version + 1,
      })),
    ),
    NeedNewerCli: Fake.control(CloudState, OF_PLUGIN, ({ plugin }, state) =>
      withCatalogued(state, plugin, (found) => ({
        ...found,
        version: found.version + 1,
        minCli: '99.0.0',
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
    RequireNewerCli: Fake.control(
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
        upload: () =>
          Effect.fail(new UploadRefused({ why: 'Fake mode keeps no Plugins' })),
        yours: Effect.succeed([]),
        delete: (plugin) => Effect.fail(new NotYours({ plugin })),
      }),
    ),
});

export type CloudState = typeof CloudState.Type;
