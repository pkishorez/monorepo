import { Effect, Layer, Option, Ref, Schedule, Stream } from 'effect';
import { isOnline } from '@kestack/connect/heartbeat';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { versionedClient } from '@kestack/rpc-toolkit/rpc/version-gap';
import {
  AppApi,
  APP_PATH,
  type CatalogPlugin,
  type Connection,
} from '../../../server/rpc/app/contract/index.ts';
import {
  type Change,
  ChangeRefused,
  Computers,
  type Listing,
} from '../contract/index.ts';

const LIST_EVERY = '5 seconds';

const origin = () => (typeof location === 'undefined' ? '' : location.origin);

const sameListing = (one: Listing, other: Listing) =>
  JSON.stringify(one) === JSON.stringify(other);

const computerOf = (connection: Connection, now: number) => ({
  id: connection.id,
  name: connection.displayName ?? connection.name,
  reported: connection.name,
  online: isOnline(connection, now),
  lastSeen: connection.lastSeen,
  outdated: connection.outdated,
  instances: connection.instances.map(
    ({ plugin, name, runner, running, status }) => ({
      plugin,
      name,
      runner,
      running,
      status,
    }),
  ),
  locals: connection.locals.map(({ name, title, about, hash }) => ({
    name,
    title,
    about,
    hash,
  })),
});

const catalogOf = (plugins: ReadonlyArray<CatalogPlugin>) =>
  plugins.map(({ name, title, about, hash, line, minConnect }) => ({
    name,
    title,
    about,
    hash,
    line,
    minConnect,
  }));

interface Refusal {
  readonly _tag: string;
  readonly message: string;
}

const reasonOf = (error: Refusal): string => {
  switch (error._tag) {
    case 'ConnectionNotFound':
      return 'Connect Cloud no longer lists this Computer.';
    case 'PluginNotFound':
      return 'Connect Cloud doesn’t offer this Plugin.';
    case 'InvalidInstanceName':
      return 'Use lowercase letters, digits and dashes for a name.';
    case 'InstanceExists':
      return 'This Plugin already has an Instance by that name here.';
    case 'InstanceNotFound':
      return 'This Instance isn’t there any more.';
    default:
      return `Couldn’t reach Connect Cloud: ${error.message}`;
  }
};

export const computersLayer = Layer.effect(
  Computers,
  Effect.gen(function* () {
    const cloud = yield* versionedClient(AppApi);
    const catalog = yield* Ref.make(
      Option.none<ReturnType<typeof catalogOf>>(),
    );
    const known = Effect.gen(function* () {
      const kept = yield* Ref.get(catalog);
      if (Option.isSome(kept)) return kept.value;
      const plugins = catalogOf(yield* cloud.Catalog());
      yield* Ref.set(catalog, Option.some(plugins));
      return plugins;
    });
    const listed: Effect.Effect<Listing> = Effect.all([
      cloud.List(),
      known,
    ]).pipe(
      Effect.map(([connections, plugins]) => ({
        _tag: 'Listed' as const,
        computers: connections.map((connection) =>
          computerOf(connection, Date.now()),
        ),
        catalog: plugins,
      })),
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'Unreachable' as const,
          reason: `Could not list your Computers: ${error.message}`,
        }),
      ),
    );
    const sent = (change: Change): Effect.Effect<unknown, Refusal> => {
      switch (change._tag) {
        case 'Add':
          return cloud.AddInstance({
            id: change.computer,
            plugin: change.plugin,
            name: change.name,
            runner: change.runner,
          });
        case 'Stop':
          return cloud.StopInstance({
            id: change.computer,
            plugin: change.plugin,
            name: change.name,
          });
        case 'Start':
          return cloud.StartInstance({
            id: change.computer,
            plugin: change.plugin,
            name: change.name,
          });
        case 'Delete':
          return cloud.DeleteInstance({
            id: change.computer,
            plugin: change.plugin,
            name: change.name,
          });
        case 'Rename':
          return cloud.Rename({
            id: change.computer,
            displayName: change.displayName,
          });
        case 'Remove':
          return cloud.Remove({ id: change.computer });
      }
    };
    return Computers.of({
      of: () =>
        Stream.fromEffectSchedule(listed, Schedule.spaced(LIST_EVERY)).pipe(
          Stream.changesWith(sameListing),
        ),
      change: (_, change) =>
        Effect.asVoid(sent(change)).pipe(
          Effect.mapError(
            (error) => new ChangeRefused({ reason: reasonOf(error) }),
          ),
        ),
    });
  }),
).pipe(Layer.provide(client(AppApi, { url: `${origin()}${APP_PATH}` })));
