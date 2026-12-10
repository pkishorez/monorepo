import { Effect, Layer, PubSub, RcMap, Schedule, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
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

const ACCOUNT = 'connect-account';

const EXPECT_USER = 'expect-user';

const pin = (
  headers: ReadonlyArray<readonly [string, string]>,
): Array<[string, string]> => {
  const account = headers.find(([name]) => name === ACCOUNT)?.[1];
  const kept = headers
    .filter(
      ([name]) =>
        account === undefined || (name !== ACCOUNT && name !== EXPECT_USER),
    )
    .map(([name, value]): [string, string] => [name, value]);
  return account === undefined ? kept : [...kept, [EXPECT_USER, account]];
};

const pinned = (protocol: Layer.Layer<RpcClient.Protocol>) =>
  Layer.effect(
    RpcClient.Protocol,
    Effect.gen(function* () {
      const inner = yield* RpcClient.Protocol;
      return {
        ...inner,
        send: (clientId, request, transferables) =>
          inner.send(
            clientId,
            request._tag === 'Request'
              ? { ...request, headers: pin(request.headers) }
              : request,
            transferables,
          ),
      } satisfies RpcClient.Protocol['Service'];
    }),
  ).pipe(Layer.provide(protocol));

const as = (account: string) => ({ headers: { [ACCOUNT]: account } });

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

const pluginOf = ({ name, source }: PluginEntry): Plugin => ({
  name,
  source: sourceText(source),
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
    const refreshed = yield* PubSub.unbounded<{
      readonly account: string;
      readonly listing: Listing;
    }>();
    const listedAs = (account: string): Effect.Effect<Listing> =>
      Effect.all([
        cloud.List(undefined, as(account)),
        cloud.PluginList(undefined, as(account)),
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
    const refresh = (account: string) =>
      Effect.flatMap(listedAs(account), (listing) =>
        PubSub.publish(refreshed, { account, listing }),
      );
    const listings = yield* RcMap.make({
      lookup: (account: string) =>
        Stream.merge(
          Stream.fromEffectSchedule(
            listedAs(account),
            Schedule.spaced(LIST_EVERY),
          ),
          Stream.fromPubSub(refreshed).pipe(
            Stream.filter((heard) => heard.account === account),
            Stream.map(({ listing }) => listing),
          ),
        ).pipe(
          Stream.changesWith(sameListing),
          Stream.share({ capacity: 'unbounded', replay: 1 }),
        ),
    });
    const sent = (
      account: string,
      change: Change,
    ): Effect.Effect<unknown, Problem> => {
      const pinnedTo = as(account);
      switch (change._tag) {
        case 'TurnOn':
          return cloud.TurnOn(
            {
              id: change.computer,
              plugin: change.plugin,
              runner: change.runner,
            },
            pinnedTo,
          );
        case 'TurnOff':
          return cloud.TurnOff(
            { id: change.computer, plugin: change.plugin },
            pinnedTo,
          );
        case 'Stop':
          return cloud.Stop(
            { id: change.computer, plugin: change.plugin },
            pinnedTo,
          );
        case 'Start':
          return cloud.Start(
            { id: change.computer, plugin: change.plugin },
            pinnedTo,
          );
        case 'Rename':
          return cloud.Rename(
            { id: change.computer, displayName: change.displayName },
            pinnedTo,
          );
        case 'RemoveComputer':
          return cloud.Remove({ id: change.computer }, pinnedTo);
        case 'RemovePlugin':
          return cloud.RemovePlugin({ name: change.plugin }, pinnedTo);
      }
    };
    return Cloud.of({
      listing: (account) => Stream.unwrap(RcMap.get(listings, account)),
      change: (account, change) =>
        sent(account, change).pipe(
          refused(reasonOf),
          Effect.andThen(refresh(account)),
        ),
      add: (account, source) =>
        cloud
          .AddPlugin({ source }, as(account))
          .pipe(refused(addReasonOf), Effect.andThen(refresh(account))),
      tokens: (account) =>
        cloud.TokenList(undefined, as(account)).pipe(refused(reasonOf)),
      createToken: (account, name) =>
        cloud.CreateToken({ name }, as(account)).pipe(refused(reasonOf)),
      revokeToken: (account, id) =>
        cloud
          .RevokeToken({ id }, as(account))
          .pipe(refused(reasonOf), Effect.asVoid),
      mcp: Effect.sync(() => `${origin()}${MCP_PATH}`),
    });
  }),
).pipe(
  Layer.provide(pinned(client(HubApi, { url: `${origin()}${HUB_PATH}` }))),
);
