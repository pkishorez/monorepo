import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { HOST_API_GENERATION } from '@kestack/connect-plugin-contract/server';
import {
  type Release,
  Releases,
  ReleaseUnavailable,
} from '../contract/index.js';

const Published = Schema.Struct({
  plugin: Schema.String,
  version: Schema.String,
  hostApi: Schema.Finite,
  tables: Schema.String,
});
type Published = typeof Published.Type;

export const ReleasesState = Schema.Struct({
  published: Schema.Array(Published),
});

const OF_PLUGIN = Schema.Struct({ plugin: Schema.String });

const releaseOf = (published: Published): Release => ({
  version: published.version,
  folder: `/fake/cache/packages/${published.plugin}/${published.version}`,
  title: `${published.plugin[0]?.toUpperCase() ?? ''}${published.plugin.slice(1)}`,
  reach: null,
  checks: true,
  hostApi: published.hostApi,
  tables: published.tables,
});

const newestOf = (state: ReleasesState, plugin: string) =>
  state.published.filter((each) => each.plugin === plugin).at(-1);

const nextPatch = (version: string) => {
  const [major = '0', minor = '0', patch = '0'] = version.split('.');
  return `${major}.${minor}.${Number(patch) + 1}`;
};

const publish =
  (change: (newest: Published, version: string) => Partial<Published>) =>
  (
    { plugin }: { readonly plugin: string },
    state: SubscriptionRef.SubscriptionRef<ReleasesState>,
  ) =>
    Effect.flatMap(SubscriptionRef.get(state), (now) => {
      const newest = newestOf(now, plugin);
      if (newest === undefined)
        return Effect.fail(`${plugin} has no Release yet`);
      const version = nextPatch(newest.version);
      return SubscriptionRef.set(state, {
        published: [
          ...now.published,
          { ...newest, version, ...change(newest, version) },
        ],
      });
    });

export const releases = Fake.make({
  name: 'releases',
  state: ReleasesState,
  initial: {
    published: [
      {
        plugin: 'echo',
        version: '0.0.1',
        hostApi: HOST_API_GENERATION,
        tables: 'echo-tables-1',
      },
      {
        plugin: 'notes',
        version: '0.0.1',
        hostApi: HOST_API_GENERATION,
        tables: 'notes-tables-1',
      },
    ],
  },
  controls: {
    Publish: Fake.control(
      ReleasesState,
      OF_PLUGIN,
      publish(() => ({})),
    ),
    PublishBreaking: Fake.control(
      ReleasesState,
      OF_PLUGIN,
      publish((newest, version) => ({
        tables: `${newest.plugin}-tables-${version}`,
      })),
    ),
    PublishForNewerCli: Fake.control(
      ReleasesState,
      OF_PLUGIN,
      publish(() => ({ hostApi: HOST_API_GENERATION + 1 })),
    ),
  },
  layer: (state) =>
    Layer.succeed(
      Releases,
      Releases.of({
        newest: (plugin) =>
          Effect.flatMap(SubscriptionRef.get(state), (now) => {
            const newest = newestOf(now, plugin);
            return newest === undefined
              ? Effect.fail(
                  new ReleaseUnavailable({
                    why: `${plugin} has no Release`,
                  }),
                )
              : Effect.succeed(releaseOf(newest));
          }),
        kept: (plugin, version) =>
          Effect.map(SubscriptionRef.get(state), (now) => {
            const found = now.published.find(
              (each) => each.plugin === plugin && each.version === version,
            );
            return found === undefined ? null : releaseOf(found);
          }),
      }),
    ),
});

export type ReleasesState = typeof ReleasesState.Type;
