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
import {
  client,
  keepSubscribed,
  status,
} from '@kestack/rpc-toolkit/rpc/websocket';
import type { AppServer } from '../../connect/index.ts';
import { APP_PATH, Refused } from '../../app-contract/index.ts';
import type { AnyAppContract, AppContract } from '../../app-contract/index.ts';
import { ToldComputers } from '../connect-ui.ts';

const PATIENCE = '10 seconds';

const KEPT_OPEN = '30 seconds';

export type Told<E> = Exclude<E, RpcClientError.RpcClientError> | Refused;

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
    readonly contract: AnyAppContract;
    readonly ask: Ask;
    readonly follow: Follow;
    readonly reachable: (computerId: string) => Stream.Stream<boolean>;
  }
>()('ConnectSdk/ui/AppServers') {}

const lineFailed = (error: unknown): error is RpcClientError.RpcClientError =>
  error instanceof RpcClientError.RpcClientError;

const connect = ({ calls }: AppContract, { url, key }: AppServer) =>
  Effect.gen(function* () {
    const line = yield* Layer.build(
      client(calls, { url: `${url}${APP_PATH}`, key }),
    );
    const server: unknown = yield* RpcClient.make(calls).pipe(
      Effect.provideContext(line),
    ) as Effect.Effect<unknown, never, Scope.Scope>;
    return { server, line };
  });

export const appServersLayer = (contract: AnyAppContract) =>
  Layer.effect(
    AppServers,
    Effect.gen(function* () {
      const told = yield* ToldComputers;
      const connections = yield* RcMap.make({
        lookup: (server: AppServer) => connect(contract as AppContract, server),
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

/** The Message `ChangeFailed`, with why an App's server or the replica refused a change. */
export const changeFailed = (
  error:
    | { readonly _tag: 'Refused'; readonly why: string }
    | { readonly _tag: 'ReplicaMutationError'; readonly message: string },
) => ({
  _tag: 'ChangeFailed' as const,
  why: error._tag === 'Refused' ? error.why : error.message,
});
