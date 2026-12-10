import { Effect, Layer, PubSub, Schedule, Stream } from 'effect';
import { isOnline, MCP_PATH } from '@kestack/connect-protocol/heartbeat';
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
  Cloud,
  type Computer,
  type Listing,
  type Plugin,
  Refused,
} from '../contract/index.ts';

const LIST_EVERY = '5 seconds';

const origin = () => (typeof location === 'undefined' ? '' : location.origin);

const sameListing = (one: Listing, other: Listing) =>
  JSON.stringify(one) === JSON.stringify(other);

const computerOf = (connection: Connection, now: number): Computer => ({
  id: connection.id,
  name: connection.displayName ?? connection.name,
  reported: connection.name,
  kind: connection.kind,
  online: isOnline(connection, now),
  lastSeen: connection.lastSeen,
  outdated: connection.outdated,
  plugins: connection.plugins.map(
    ({ plugin, title, on, runner, running, status, update }) => ({
      plugin,
      title,
      on,
      runner,
      running,
      status,
      update,
    }),
  ),
});

const pluginOf = ({ name, source, official }: PluginEntry): Plugin => ({
  name,
  source: sourceText(source),
  official,
});

interface Problem {
  readonly _tag: string;
  readonly message: string;
}

const reasonOf = (error: Problem): string => {
  switch (error._tag) {
    case 'ConnectionNotFound':
      return 'Cloud no longer lists this Computer.';
    case 'PluginNotFound':
      return 'This app isn’t on your list any more.';
    case 'PluginOff':
      return 'This app is off on this Computer now.';
    case 'OfficialPlugin':
      return 'An official app can be turned off on a Computer, not removed.';
    default:
      return `Couldn’t reach Cloud: ${error.message}`;
  }
};

const addReasonOf = (error: Problem & { readonly name?: string }): string => {
  switch (error._tag) {
    case 'SourceInvalid':
      return 'That isn’t a GitHub address such as github.com/<owner>/<repo>#<app>.';
    case 'PluginTaken':
      return `You already have an app named ${error.name ?? 'that'}.`;
    case 'OfficialPlugin':
      return `${error.name ?? 'That'} is an official app’s name, so it’s reserved.`;
    default:
      return `Couldn’t reach Cloud: ${error.message}`;
  }
};

const refused =
  (reason: (error: Problem) => string) =>
  <A, E extends Problem, R>(effect: Effect.Effect<A, E, R>) =>
    Effect.mapError(effect, (error) => new Refused({ reason: reason(error) }));

export const cloudLayer = Layer.effect(
  Cloud,
  Effect.gen(function* () {
    const cloud = yield* versionedClient(HubApi);
    const refreshed = yield* PubSub.unbounded<Listing>();
    const listed: Effect.Effect<Listing> = Effect.all([
      cloud.List(),
      cloud.PluginList(),
    ]).pipe(
      Effect.map(([connections, plugins]) => ({
        _tag: 'Listed' as const,
        computers: connections.map((connection) =>
          computerOf(connection, Date.now()),
        ),
        plugins: plugins.map(pluginOf),
      })),
      Effect.catch((error) =>
        Effect.succeed({
          _tag: 'Unreachable' as const,
          reason: `Could not list your Computers: ${error.message}`,
        }),
      ),
    );
    const refresh = Effect.flatMap(listed, (listing) =>
      PubSub.publish(refreshed, listing),
    );
    const sent = (change: Change): Effect.Effect<unknown, Problem> => {
      switch (change._tag) {
        case 'TurnOn':
          return cloud.TurnOn({
            id: change.computer,
            plugin: change.plugin,
            runner: change.runner,
          });
        case 'TurnOff':
          return cloud.TurnOff({ id: change.computer, plugin: change.plugin });
        case 'Stop':
          return cloud.Stop({ id: change.computer, plugin: change.plugin });
        case 'Start':
          return cloud.Start({ id: change.computer, plugin: change.plugin });
        case 'Rename':
          return cloud.Rename({
            id: change.computer,
            displayName: change.displayName,
          });
        case 'RemoveComputer':
          return cloud.Remove({ id: change.computer });
        case 'RemovePlugin':
          return cloud.RemovePlugin({ name: change.plugin });
      }
    };
    return Cloud.of({
      listing: () =>
        Stream.merge(
          Stream.fromEffectSchedule(listed, Schedule.spaced(LIST_EVERY)),
          Stream.fromPubSub(refreshed),
        ).pipe(Stream.changesWith(sameListing)),
      change: (_, change) =>
        sent(change).pipe(refused(reasonOf), Effect.andThen(refresh)),
      add: (_, source) =>
        cloud
          .AddPlugin({ source })
          .pipe(refused(addReasonOf), Effect.andThen(refresh)),
      tokens: () => cloud.TokenList().pipe(refused(reasonOf)),
      createToken: (_, name) =>
        cloud.CreateToken({ name }).pipe(refused(reasonOf)),
      revokeToken: (_, id) =>
        cloud.RevokeToken({ id }).pipe(refused(reasonOf), Effect.asVoid),
      mcp: Effect.sync(() => `${origin()}${MCP_PATH}`),
    });
  }),
).pipe(Layer.provide(client(HubApi, { url: `${origin()}${HUB_PATH}` })));
