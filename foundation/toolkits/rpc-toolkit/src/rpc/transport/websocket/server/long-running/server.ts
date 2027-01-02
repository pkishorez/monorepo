import { Context, Deferred, Effect, Layer } from 'effect';
import { HttpRouter, HttpServerRequest, HttpServerResponse } from 'effect/http';
import { NetAddress } from 'effect/net';
import { RpcServer, type Rpc, type RpcGroup } from 'effect/rpc';
import { Socket, SocketServer } from 'effect/socket';
import { keyOffered, sameKey } from '../../key/index.ts';
import { serializationLayer } from '../../serialization/index.ts';
import type { ConnectionEnd, ConnectionSlot } from '../connection/index.ts';

type HasEnded = Effect.Effect<boolean>;

const CurrentHasEnded = /*#__PURE__*/ Context.Reference<HasEnded>(
  '@kestack/rpc-toolkit/rpc/websocket/long-running/HasEnded',
  { defaultValue: () => Effect.succeed(false) },
);

const endingWhen = (
  { writer }: Socket.Socket,
  keep: Effect.Effect<ConnectionEnd | null>,
) =>
  Effect.map(writer, ({ write }): HasEnded => {
    let ended = false;
    return Effect.gen(function* () {
      if (ended) return true;
      const end = yield* keep;
      if (ended || end === null) return ended;
      ended = true;
      yield* Effect.ignore(write(new Socket.CloseEvent(end.code, end.reason)));
      return true;
    });
  });

type Serve = (socket: Socket.Socket) => Effect.Effect<void>;

const makeProtocol = (path: string) =>
  Effect.gen(function* () {
    const serving = yield* Deferred.make<Serve>();
    const protocol = yield* RpcServer.makeProtocolSocketServer.pipe(
      Effect.provideService(SocketServer.SocketServer, {
        address: NetAddress.unixPathAddress(path),
        run: <R, E, _>(
          serve: (socket: Socket.Socket) => Effect.Effect<_, E, R>,
        ) =>
          Effect.contextWith((built: Context.Context<R>) =>
            Effect.andThen(
              Deferred.succeed(serving, (socket) =>
                serve(socket).pipe(
                  Effect.asVoid,
                  Effect.orDie,
                  Effect.updateContext((opened: Context.Context<never>) =>
                    Context.merge(built, opened),
                  ),
                ),
              ),
              Effect.never,
            ),
          ),
      }),
    );
    const clients = new Map<number, HasEnded>();
    const hasEnded = (clientId: number) =>
      clients.get(clientId) ?? Effect.succeed(false);
    return {
      serve: yield* Deferred.await(serving),
      forget: (clientId: number) =>
        Effect.sync(() => void clients.delete(clientId)),
      protocol: RpcServer.Protocol.of({
        ...protocol,
        run: (write) =>
          protocol.run((clientId, message) =>
            Effect.flatMap(CurrentHasEnded, (current) => {
              clients.set(clientId, current);
              return write(clientId, message);
            }),
          ),
        send: (clientId, response, transferables) =>
          Effect.gen(function* () {
            if (response._tag === 'Chunk' && (yield* hasEnded(clientId)))
              return;
            yield* protocol.send(clientId, response, transferables);
            if (response._tag === 'Exit') yield* hasEnded(clientId);
          }),
      }),
    };
  });

/**
 * Serves `group` over WebSockets speaking JSON, at `path` of the current
 * `HttpRouter`, in a program that keeps running.
 *
 * With `key`, a socket opens only for a client that offers the same `key`;
 * any other is refused with a 401 before it opens. The sockets live in memory,
 * so they end with the program, such as a Node server.
 */
export const server = <Rpcs extends Rpc.Any, E, R, A = never>(
  group: RpcGroup.RpcGroup<Rpcs>,
  handlers: Layer.Layer<
    Rpc.ToHandler<Rpcs> | Rpc.Middleware<Rpcs> | Rpc.ServicesServer<Rpcs>,
    E,
    R
  >,
  options: {
    readonly path: HttpRouter.PathInput;
    readonly key?: string | undefined;
    readonly connection?: ConnectionSlot<A> | undefined;
    /** Speaks Effect's SchemaBinary instead of JSON, to a `client` with `binary` too. */
    readonly binary?: boolean | undefined;
  },
): Layer.Layer<never, E, R | HttpRouter.HttpRouter> => {
  const { path, key, connection, binary } = options;

  const contextOf = (request: HttpServerRequest.HttpServerRequest) =>
    connection === undefined
      ? Effect.succeed({
          context: Context.empty(),
          keep: Effect.succeed(null),
        })
      : Effect.map(connection.initial(request), (value) => ({
          context: Context.make(connection.tag, value),
          keep: Effect.suspend(
            () => connection.keep?.(value) ?? Effect.succeed(null),
          ),
        }));

  const open = (serve: Serve) =>
    Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest;
      const offered = keyOffered(request.headers['sec-websocket-protocol']);
      if (key !== undefined && (offered === null || !sameKey(offered, key)))
        return HttpServerResponse.empty({ status: 401 });

      const { context, keep } = yield* contextOf(request);
      const socket = yield* Effect.orDie(request.upgrade);
      const hasEnded = yield* endingWhen(socket, keep);
      yield* serve(socket).pipe(
        Effect.provideContext(Context.add(context, CurrentHasEnded, hasEnded)),
      );
      return HttpServerResponse.empty();
    }).pipe(
      Effect.catch((rejection: HttpServerResponse.HttpServerResponse) =>
        Effect.succeed(rejection),
      ),
    );

  return Layer.unwrap(
    Effect.gen(function* () {
      const router = yield* HttpRouter.HttpRouter;
      const { protocol, serve, forget } = yield* makeProtocol(path);
      yield* router.add('GET', path, open(serve));
      return RpcServer.layer(group, { onDisconnect: forget }).pipe(
        Layer.provide(Layer.succeed(RpcServer.Protocol, protocol)),
      );
    }),
  ).pipe(Layer.provide(handlers), Layer.provide(serializationLayer(binary)));
};
