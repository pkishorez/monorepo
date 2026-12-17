import { Effect, Layer, Option, RcMap, Schedule, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { isOnline } from '@kestack/connect-cloud-contract/heartbeat';
import {
  HUB_LIVE_PATH,
  keep,
  type Kept,
  type Live,
  type Lives,
  sightHere,
} from '@kestack/connect-cloud-contract/live';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { versionedClient } from '@kestack/rpc-toolkit/rpc/version-gap';
import {
  type Connection,
  HUB_PATH,
  HubApi,
  type PluginEntry,
} from '@kestack/connect-cloud-contract/hub';
import { sourceText } from '@kestack/connect-plugin-contract/shared';
import {
  type Behind,
  type Change,
  Cloud,
  type Computer,
  type Listing,
  type Plugin,
  Refused,
} from '../contract/index.ts';
import { relayOver, type Signing } from './relay.ts';
import { Place } from '../../place/contract/index.ts';
import { SignIns } from '../../sign-ins/contract/index.ts';

const AWAIT_EVERY = '5 seconds';

const AWAIT_TIMES = 120;

const AWAIT_LATER = '1 minute';

const REPORTS_WITHIN = '1 second';

const RELEASES_EVERY = '5 minutes';

const RELEASES_AGAIN = '5 seconds';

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

type Listed = Extract<Listing, { _tag: 'Listed' }>;

const sameListing = (one: Listing, other: Listing) =>
  JSON.stringify(one) === JSON.stringify(other);

const computerOf = (
  connection: Connection,
  now: number,
  behind: Behind | undefined,
): Computer => ({
  ...(behind === undefined ? {} : { behind }),
  id: connection.id,
  name: connection.displayName ?? connection.name,
  reported: connection.name,
  kind: connection.kind,
  online: isOnline(connection, now),
  lastSeen: connection.lastSeen,
  outdated: connection.outdated,
  plugins: connection.plugins.map(
    ({
      plugin,
      title,
      on,
      runner,
      running,
      status,
      update,
      takesLinks,
      version,
    }) => ({
      plugin,
      title,
      on,
      runner,
      running,
      status,
      update,
      takesLinks,
      version,
    }),
  ),
});

const KIND = {
  Official: 'official',
  Folder: 'local',
  GitHub: 'other',
  Release: 'other',
} as const;

const pluginOf = ({ name, source }: PluginEntry): Plugin => ({
  name,
  source: sourceText(source),
  kind: KIND[source._tag],
});

interface Problem {
  readonly _tag: string;
  readonly why?: string;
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
    case 'ReloadFailed':
    case 'UpdateFailed':
      return error.why ?? error.message;
    default:
      return `Couldn’t reach Cloud: ${error.message}`;
  }
};

const installReasonOf = (error: Problem): string =>
  error._tag === 'PluginNotFound'
    ? 'Connect doesn’t offer this app any more.'
    : reasonOf(error);

const refused =
  (reason: (error: Problem) => string) =>
  <A, E extends Problem, R>(effect: Effect.Effect<A, E, R>) =>
    Effect.mapError(effect, (error) => new Refused({ reason: reason(error) }));

const lineTo =
  (
    connect: string,
    bearer: Effect.Effect<string | null>,
  ): ((computer: string) => (signal: AbortSignal) => Promise<Response>) =>
  (computer) =>
  async (signal) => {
    const token = await Effect.runPromise(bearer);
    return fetch(`${connect}${HUB_LIVE_PATH}${encodeURIComponent(computer)}`, {
      method: 'POST',
      cache: 'no-store',
      signal,
      ...(token === null
        ? { credentials: 'include' }
        : { headers: { authorization: `Bearer ${token}` } }),
    });
  };

const shownLive = (computer: Computer, live: Live | undefined): Computer => {
  if (live?._tag === 'Down') return { ...computer, online: false };
  if (live?._tag !== 'Live') return computer;
  return {
    ...computer,
    online: true,
    plugins: computer.plugins.map((plugin) => {
      const now = Object.hasOwn(live.plugins, plugin.plugin)
        ? live.plugins[plugin.plugin]!
        : null;
      return now === null
        ? { ...plugin, status: null }
        : {
            ...plugin,
            title:
              now.title === '' || now.title === plugin.plugin
                ? plugin.title
                : now.title,
            status: now.status,
            update: now.update,
            takesLinks: now.takesLinks === true,
            version: now.version || plugin.version,
          };
    }),
  };
};

const isStale = ({ computers }: Listed, lives: Lives) =>
  computers.some(({ id, plugins }) => {
    const live = lives[id];
    if (live?._tag !== 'Live') return false;
    const on = plugins.filter((plugin) => plugin.on);
    return (
      on.length !== Object.keys(live.plugins).length ||
      on.some(({ plugin, running }) => {
        const status = live.plugins[plugin]?.status;
        return status === undefined || (status._tag === 'Stopped') === running;
      })
    );
  });

const listingOf = ({ answer, failed, lives }: Kept<Listed>) =>
  failed !== null
    ? Option.some<Listing>({
        _tag: 'Unreachable',
        reason: `Could not list your Computers: ${failed}`,
      })
    : Option.map(answer, (listed): Listing => ({
        ...listed,
        computers: listed.computers.map((computer) =>
          shownLive(computer, lives[computer.id]),
        ),
      }));

export const cloudLayer = Layer.effect(
  Cloud,
  Effect.gen(function* () {
    const cloud = yield* versionedClient(HubApi);
    const sight = yield* sightHere;
    const { connect, phone } = yield* Place;
    const signIns = yield* SignIns;
    const signing: Signing = (account) =>
      phone === null
        ? Effect.succeed({
            credentials: 'include',
            headers: { [EXPECT_USER]: account },
          })
        : Effect.flatMap(signIns.bearer(account), (token) =>
            token === null
              ? Effect.fail(
                  new Refused({
                    reason: 'Sign in again to reach your Computers.',
                  }),
                )
              : Effect.succeed({
                  credentials: 'omit',
                  headers: { authorization: `Bearer ${token}` },
                }),
          );
    const listed = (account: string) =>
      cloud.Listing(undefined, as(account)).pipe(
        Effect.map(({ computers, plugins, behind }) => ({
          _tag: 'Listed' as const,
          computers: computers.map((connection) =>
            computerOf(connection, Date.now(), behind?.[connection.id]),
          ),
          plugins: plugins.map(pluginOf),
        })),
        Effect.mapError((error) => error.message),
      );
    const keepers = yield* RcMap.make({
      lookup: (account: string) =>
        keep<Listed>({
          ask: listed(account),
          computers: ({ computers }) => computers.map(({ id }) => id),
          isStale,
          open: lineTo(connect, signIns.bearer(account)),
          sight,
        }),
    });
    const refresh = (account: string) =>
      RcMap.get(keepers, account).pipe(
        Effect.flatMap(({ ask }) => ask),
        Effect.scoped,
      );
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
        case 'Install':
          return cloud.Install(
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
        case 'Reload':
          return cloud
            .Reload({ id: change.computer, plugin: change.plugin }, pinnedTo)
            .pipe(Effect.andThen(Effect.sleep(REPORTS_WITHIN)));
        case 'Rename':
          return cloud.Rename(
            { id: change.computer, displayName: change.displayName },
            pinnedTo,
          );
        case 'RemoveComputer':
          return cloud.Remove({ id: change.computer }, pinnedTo);
        case 'Update':
          return cloud.Update({ id: change.computer }, pinnedTo);
        case 'RemovePlugin':
          return cloud.RemovePlugin({ name: change.plugin }, pinnedTo);
        case 'Reorder':
          return cloud.Reorder({ ids: change.computers }, pinnedTo);
      }
    };
    return Cloud.of({
      ...relayOver(connect, signing),
      listing: (account) =>
        Stream.unwrap(
          Effect.map(RcMap.get(keepers, account), ({ changes }) =>
            changes.pipe(
              Stream.map(listingOf),
              Stream.filter(Option.isSome),
              Stream.map(({ value }) => value),
              Stream.changesWith(sameListing),
            ),
          ),
        ),
      refresh: (account) =>
        Effect.gen(function* () {
          const { ask, changes } = yield* RcMap.get(keepers, account);
          yield* ask;
          const now = yield* Stream.runHead(changes);
          if (Option.isSome(now) && now.value.failed !== null)
            return yield* new Refused({ reason: now.value.failed });
        }).pipe(Effect.scoped),
      awaitComputer: (account) =>
        Effect.gen(function* () {
          const { ask } = yield* RcMap.get(keepers, account);
          for (let looked = 0; ; looked += 1) {
            yield* Effect.sleep(
              looked < AWAIT_TIMES ? AWAIT_EVERY : AWAIT_LATER,
            );
            yield* sight.shown;
            yield* ask;
          }
        }).pipe(Effect.scoped),
      change: (account, change) =>
        sent(account, change).pipe(
          refused(change._tag === 'Install' ? installReasonOf : reasonOf),
          Effect.andThen(refresh(account)),
        ),
      releases: (account) =>
        Stream.fromEffectSchedule(
          cloud.Releases(undefined, as(account)).pipe(
            Effect.map((apps) =>
              apps.map(({ name, title, about, version, permissions }) => ({
                name,
                title,
                about,
                version,
                permissions: permissions ?? {},
              })),
            ),
            Effect.retry(Schedule.spaced(RELEASES_AGAIN)),
            Effect.orDie,
          ),
          Schedule.spaced(RELEASES_EVERY),
        ),
    });
  }),
).pipe(
  Layer.provide(
    Layer.unwrap(
      Effect.map(Place, ({ connect }) =>
        pinned(client(HubApi, { url: `${connect}${HUB_PATH}` })),
      ),
    ),
  ),
);
