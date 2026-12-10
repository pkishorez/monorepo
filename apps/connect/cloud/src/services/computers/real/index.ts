import { Effect, Layer, Schedule, Stream } from 'effect';
import { isOnline } from '@kestack/connect-protocol/heartbeat';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { versionedClient } from '@kestack/rpc-toolkit/rpc/version-gap';
import {
  type Connection,
  HUB_PATH,
  HubApi,
  type PluginEntry,
} from '@kestack/connect-protocol/hub';
import { sourceText } from '@kestack/connect-protocol/package';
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
  plugins: connection.plugins
    .filter(({ on }) => on)
    .map(({ plugin, runner, running, status }) => ({
      plugin,
      runner,
      running,
      status,
    })),
});

const ADDED = 'added';

const collectionOf = (plugins: ReadonlyArray<PluginEntry>) =>
  plugins.map(({ name, source, official }) => ({
    name,
    title: name,
    about: sourceText(source),
    hash: '',
    line: '',
    minCli: '',
    owner: official ? null : ADDED,
  }));

interface Refusal {
  readonly _tag: string;
  readonly message: string;
}

const reasonOf = (error: Refusal): string => {
  switch (error._tag) {
    case 'ConnectionNotFound':
      return 'Cloud no longer lists this Computer.';
    case 'PluginNotFound':
      return 'Cloud doesn’t offer this Plugin.';
    case 'OfficialPlugin':
      return 'An Official Plugin can only be turned off, not removed.';
    case 'PluginOff':
      return 'This Plugin is off on this Computer now.';
    default:
      return `Couldn’t reach Cloud: ${error.message}`;
  }
};

export const computersLayer = Layer.effect(
  Computers,
  Effect.gen(function* () {
    const cloud = yield* versionedClient(HubApi);
    const listed: Effect.Effect<Listing> = Effect.all([
      cloud.List(),
      Effect.map(cloud.PluginList(), collectionOf),
    ]).pipe(
      Effect.map(([connections, plugins]) => ({
        _tag: 'Listed' as const,
        computers: connections.map((connection) =>
          computerOf(connection, Date.now()),
        ),
        collection: plugins,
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
        case 'TurnOn':
          return cloud.TurnOn({
            id: change.computer,
            plugin: change.plugin,
            runner: change.runner,
          });
        case 'Stop':
          return cloud.Stop({ id: change.computer, plugin: change.plugin });
        case 'Start':
          return cloud.Start({ id: change.computer, plugin: change.plugin });
        case 'TurnOff':
          return cloud.TurnOff({ id: change.computer, plugin: change.plugin });
        case 'Rename':
          return cloud.Rename({
            id: change.computer,
            displayName: change.displayName,
          });
        case 'Remove':
          return cloud.Remove({ id: change.computer });
        case 'Delete':
          return cloud.RemovePlugin({ name: change.plugin });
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
).pipe(Layer.provide(client(HubApi, { url: `${origin()}${HUB_PATH}` })));
