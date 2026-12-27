import {
  Cause,
  Context,
  Effect,
  Equal,
  Layer,
  Option,
  RcMap,
  Stream,
} from 'effect';
import type { Scope } from 'effect';
import { RpcClient, RpcClientError } from 'effect/rpc';
import type { Rpc, RpcGroup } from 'effect/rpc';
import { Replica, Sync } from '@kestack/replica-toolkit';
import type { Strategy } from '@kestack/replica-toolkit';
import { stdRow } from '@kestack/replica-toolkit/std-toolkit';
import type { StdRow } from '@kestack/replica-toolkit/std-toolkit';
import {
  client,
  keepSubscribed,
  status,
} from '@kestack/rpc-toolkit/rpc/websocket';
import type { EntityMeta } from '@kestack/std-toolkit/core';
import { COMPUTER_GROUP } from '../../connect/index.ts';
import type { AppServer } from '../../connect/index.ts';
import { APP_PATH, Refused } from '../../app-contract/index.ts';
import { ToldComputers } from '../connect-ui.ts';

const PATIENCE = '10 seconds';

const KEPT_OPEN = '30 seconds';

type Told<E> = Exclude<E, RpcClientError.RpcClientError> | Refused;

type Ask = <Client, A, E, R>(
  computerId: string,
  call: (server: Client) => Effect.Effect<A, E, R>,
) => Effect.Effect<A, Told<E>, R>;

type Follow = <Client, A, E, R>(
  computerId: string,
  listen: (server: Client) => Stream.Stream<A, E, R>,
) => Stream.Stream<A, Told<E>, R>;

/** The App's server on every Computer, one connection to each in use. */
export class AppServers extends Context.Service<
  AppServers,
  {
    readonly contract: RpcGroup.Any;
    readonly ask: Ask;
    readonly follow: Follow;
    readonly reachable: (computerId: string) => Stream.Stream<boolean>;
  }
>()('ConnectSdk/ui/AppServers') {}

const lineFailed = (error: unknown): error is RpcClientError.RpcClientError =>
  error instanceof RpcClientError.RpcClientError;

const connect = <Rpcs extends Rpc.Any>(
  contract: RpcGroup.RpcGroup<Rpcs>,
  { url, key }: AppServer,
) =>
  Effect.gen(function* () {
    const line = yield* Layer.build(
      client(contract, { url: `${url}${APP_PATH}`, key }),
    );
    const server: unknown = yield* RpcClient.make(contract).pipe(
      Effect.provideContext(line),
    ) as Effect.Effect<unknown, never, Scope.Scope>;
    return { server, line };
  });

export const appServersLayer = <Rpcs extends Rpc.Any>(
  contract: RpcGroup.RpcGroup<Rpcs>,
) =>
  Layer.effect(
    AppServers,
    Effect.gen(function* () {
      const told = yield* ToldComputers;
      const connections = yield* RcMap.make({
        lookup: (server: AppServer) => connect(contract, server),
        idleTimeToLive: KEPT_OPEN,
      });

      const at = (computerId: string) =>
        told.pipe(
          Stream.map(
            (computers) =>
              computers.find((one) => one.computerId === computerId) ?? null,
          ),
        );

      const serverAt = (computerId: string) =>
        at(computerId).pipe(
          Stream.map((computer) => computer?.server ?? null),
          Stream.changesWith((left, right) => Equal.equals(left, right)),
        );

      const ask: Ask = (computerId, call) =>
        Effect.scoped(
          Effect.gen(function* () {
            const computer = yield* Stream.runHead(at(computerId)).pipe(
              Effect.map(Option.getOrNull),
            );
            const name = computer?.name ?? 'That Computer';
            const away = new Refused({ why: `${name} cannot be reached` });
            const address = computer?.server ?? null;
            if (address === null) return yield* away;
            const { server, line } = yield* RcMap.get(connections, address);
            const connected = status.pipe(Stream.provideContext(line));
            yield* connected.pipe(
              Stream.filter((now) => now === 'connected'),
              Stream.runHead,
              Effect.timeoutOrElse({
                duration: PATIENCE,
                orElse: () => Effect.fail(away),
              }),
            );
            const gone = new Refused({
              why: `${name} went away before it answered`,
            });
            const lost = Stream.merge(
              Stream.filter(connected, (now) => now !== 'connected'),
              Stream.filter(
                serverAt(computerId),
                (now) => !Equal.equals(now, address),
              ),
            ).pipe(Stream.runHead, Effect.andThen(gone));
            return yield* Effect.raceFirst(
              call(server as never).pipe(
                Effect.mapError((error) =>
                  lineFailed(error)
                    ? new Refused({ why: error.message })
                    : error,
                ),
                Effect.catchCauseIf(Cause.hasInterruptsOnly, () => gone),
              ),
              lost,
            );
          }),
        ) as never;

      const follow: Follow = (computerId, listen) =>
        serverAt(computerId).pipe(
          Stream.switchMap((address) =>
            address === null
              ? Stream.never
              : Stream.unwrap(
                  Effect.map(
                    RcMap.get(connections, address),
                    ({ server, line }) =>
                      keepSubscribed(() =>
                        listen(server as never).pipe(
                          Stream.catch((error) =>
                            lineFailed(error)
                              ? Stream.never
                              : Stream.fail(error),
                          ),
                          Stream.catchCauseIf(
                            Cause.hasInterruptsOnly,
                            () => Stream.never,
                          ),
                        ),
                      ).pipe(Stream.provideContext(line)),
                  ),
                ),
          ),
        ) as never;

      return {
        contract,
        ask,
        follow,
        reachable: (computerId) =>
          Stream.map(serverAt(computerId), (address) => address !== null),
      };
    }),
  );

const ComputerGroup = Replica.root().child(COMPUTER_GROUP);

interface Envelope<T extends object> {
  readonly value: T;
  readonly meta: EntityMeta;
}

/** The two calls that feed a Collection from an App's server. */
export interface Calls<Server, T extends object, E, R, E2, R2> {
  /** Answers every change after a point. */
  readonly after: (
    server: Server,
    after: string | null,
  ) => Effect.Effect<ReadonlyArray<Envelope<T>>, E, R>;
  /** Sends the changes after a point, then each one as it happens. */
  readonly live: (
    server: Server,
    after: string | null,
  ) => Stream.Stream<ReadonlyArray<Envelope<T>>, E2, R2>;
}

/** The `group`, `gate` and `sync` of a Collection whose rows are kept apart by `computerId`. */
export interface AppServerRows<T extends object, R> {
  readonly group: typeof ComputerGroup;
  readonly gate: (keys: {
    readonly computerId: string;
  }) => Stream.Stream<boolean, never, AppServers>;
  readonly sync: (keys: {
    readonly computerId: string;
  }) => Strategy<StdRow<T>, AppServers | R>;
}

/** An App's server on any of its Computers, as `appServer` makes it. */
export interface AppServerOnComputers<Rpcs extends Rpc.Any> {
  /** Asks one Computer's server once; it fails at once when it cannot be reached. */
  readonly ask: <A, E, R>(
    computerId: string,
    call: (server: Client<Rpcs>) => Effect.Effect<A, E, R>,
  ) => Effect.Effect<A, Told<E>, R | AppServers>;
  /** Follows a stream of one Computer's server, opened again after every reconnect. */
  readonly follow: <A, E, R>(
    computerId: string,
    listen: (server: Client<Rpcs>) => Stream.Stream<A, E, R>,
  ) => Stream.Stream<A, Told<E>, R | AppServers>;
  /** Feeds a Collection of std-toolkit rows. */
  readonly rows: <T extends object, E, R, E2, R2>(
    calls: Calls<Client<Rpcs>, T, E, R, E2, R2>,
  ) => AppServerRows<T, R | R2>;
}

type Client<Rpcs extends Rpc.Any> = RpcClient.RpcClient<
  Rpcs,
  RpcClientError.RpcClientError
>;

/**
 * This App's own server on any of its Computers, typed by its contract.
 *
 * Nothing here holds an address: a Computer is named by its `computerId`, and
 * its connection is made again when its address or key changes.
 */
export const appServer = <Rpcs extends Rpc.Any>(
  contract: RpcGroup.RpcGroup<Rpcs>,
): AppServerOnComputers<Rpcs> => {
  type Server = AppServerOnComputers<Rpcs>;

  const servers = Effect.flatMap(AppServers, (found) =>
    found.contract === contract
      ? Effect.succeed(found)
      : Effect.die(
          new Error(
            'appServer was given another contract than defineAppUi: an App has one',
          ),
        ),
  );

  const ask: Server['ask'] = (computerId, call) =>
    Effect.flatMap(servers, (found) => found.ask(computerId, call));

  const follow: Server['follow'] = (computerId, listen) =>
    Stream.unwrap(
      Effect.map(servers, (found) => found.follow(computerId, listen)),
    );

  const rows: Server['rows'] = <T extends object, E, R, E2, R2>(
    calls: Calls<Client<Rpcs>, T, E, R, E2, R2>,
  ) => ({
    group: ComputerGroup,
    gate: ({ computerId }) =>
      Stream.unwrap(
        Effect.map(servers, (found) => found.reachable(computerId)),
      ),
    sync: ({ computerId }) =>
      Sync.oldToNew<StdRow<T>, AppServers | R | R2>({
        fetch: ({ after }) =>
          ask(computerId, (server) =>
            calls.after(server, after?._u ?? null),
          ).pipe(Effect.map((found) => found.map(stdRow))),
        subscribe: ({ after }) =>
          follow(computerId, (server) =>
            calls.live(server, after?._u ?? null),
          ).pipe(Stream.map((found) => found.map(stdRow))),
      }),
  });

  return { ask, follow, rows };
};

/** The Message `ChangeFailed`, with why an App's server or the replica refused a change. */
export const changeFailed = (
  error:
    | { readonly _tag: 'Refused'; readonly why: string }
    | { readonly _tag: 'ReplicaMutationError'; readonly message: string },
) => ({
  _tag: 'ChangeFailed' as const,
  why: error._tag === 'Refused' ? error.why : error.message,
});
