import * as Cloudflare from '@alchemy.run/cloudflare';
import type * as cf from '@cloudflare/workers-types';
import {
  Deferred,
  Effect,
  Layer,
  ManagedRuntime,
  Option,
  Queue,
  Schema,
} from 'effect';
import type { HttpServerResponse } from 'effect/http';
import { HttpServerRequest } from 'effect/http';
import {
  RpcSerialization,
  RpcServer,
  Rpc,
  RpcMessage,
  type RpcGroup,
  RpcSchema,
} from 'effect/rpc';
import type { ConnectionSlot } from '../connection/index.ts';
import {
  CheckpointStorage,
  InvocationKind,
  makeStreamCheckpoint,
} from './replay/index.ts';
import { makeStreamStore, type SavedStream } from './stream-store.ts';

/**
 * A connection's value, kept with its socket, and there again on every wake.
 */
export interface StoredConnectionSlot<A> extends ConnectionSlot<A> {
  /**
   * Writes and reads the value; leave it out for plain cloneable data.
   *
   * A stored value outlives a deploy. With a schema, one whose shape has
   * changed falls back to the tag's default instead of being read wrongly.
   */
  readonly schema?: Schema.Codec<A, unknown> | undefined;
}

const nextClientId = (used: ReadonlySet<number>): number => {
  const values = new Uint32Array(1);
  let candidate: number;
  do {
    crypto.getRandomValues(values);
    candidate = values[0] ?? 0;
  } while (used.has(candidate));
  return candidate;
};

/** Close code for a socket whose saved record is gone; the client reconnects and resubscribes. */
export const RESUME_LOST = 4000;

/**
 * Serves `group` over the hibernating WebSockets of the Durable Object it runs
 * in, speaking JSON.
 *
 * Returns the callbacks the Durable Object returns. On wake, every saved stream
 * runs again through the server middleware, with `InvocationKind` as `replay`.
 */
export const server = Effect.fnUntraced(function* <
  Rpcs extends Rpc.Any,
  E,
  A = never,
>(
  group: RpcGroup.RpcGroup<Rpcs>,
  handlers: Layer.Layer<
    Rpc.ToHandler<Rpcs> | Rpc.Middleware<Rpcs> | Rpc.ServicesServer<Rpcs>,
    E
  >,
  {
    connection,
  }: { readonly connection?: StoredConnectionSlot<A> | undefined } = {},
) {
  const state = yield* Cloudflare.DurableObjectState;
  const store = yield* makeStreamStore(state.raw.storage);
  const serialization = yield* RpcSerialization.RpcSerialization;
  const sockets = new Map<number, Cloudflare.WebSocket>();
  const clientIds = new WeakMap<Cloudflare.RawWebSocket, number>();
  const connections = new Map<number, Option.Option<A>>();
  const parsers = new WeakMap<
    Cloudflare.RawWebSocket,
    RpcSerialization.Parser
  >();

  const decodeConnection = connection?.schema
    ? Schema.decodeUnknownOption(connection.schema)
    : undefined;

  const parserFor = (socket: Cloudflare.WebSocket) => {
    const existing = parsers.get(socket.ws);
    if (existing) return existing;
    const parser = serialization.makeUnsafe();
    parsers.set(socket.ws, parser);
    return parser;
  };

  const { encode } = serialization.makeUnsafe();
  const { WebSocketRequestResponsePair: Pair } = globalThis as unknown as Pick<
    typeof cf,
    'WebSocketRequestResponsePair'
  >;
  yield* state.setWebSocketAutoResponse(
    new Pair(
      encode(RpcMessage.constPing) as string,
      encode(RpcMessage.constPong) as string,
    ),
  );

  const connectionValue = (stored: unknown): Option.Option<A> => {
    if (stored === undefined) return Option.none();
    return decodeConnection
      ? decodeConnection(stored)
      : Option.some(stored as A);
  };

  const register = (
    socket: Cloudflare.WebSocket,
    clientId: number,
    value: Option.Option<A>,
  ) => {
    sockets.set(clientId, socket);
    clientIds.set(socket.ws, clientId);
    connections.set(clientId, value);
  };

  const unregister = (clientId: number) => {
    sockets.delete(clientId);
    connections.delete(clientId);
  };

  const hasEnded = (clientId: number, socket: Cloudflare.WebSocket) =>
    Effect.gen(function* () {
      const value = connections.get(clientId);
      if (connection?.keep === undefined || !value || Option.isNone(value))
        return false;
      const end = yield* connection.keep(value.value);
      if (end === null) return false;
      if (sockets.get(clientId)?.ws === socket.ws) {
        unregister(clientId);
        yield* store.forget(clientId);
        yield* Queue.offer(disconnects, clientId);
        yield* socket.close(end.code, end.reason);
      }
      return true;
    });

  const resumeLost = (socket: Cloudflare.WebSocket) =>
    socket.close(RESUME_LOST, 'resume lost');

  const saved: Array<
    readonly [Cloudflare.WebSocket, ReadonlyArray<SavedStream>]
  > = [];
  for (const socket of yield* state.getWebSockets()) {
    const record = yield* store.load(socket);
    if (Option.isNone(record) || sockets.has(record.value.clientId)) {
      yield* resumeLost(socket);
      continue;
    }
    const value = connectionValue(record.value.connection);
    if (connection?.keep !== undefined && Option.isNone(value)) {
      yield* resumeLost(socket);
      continue;
    }
    register(socket, record.value.clientId, value);
    saved.push([socket, record.value.streams]);
  }
  yield* store.reconcile(new Set(sockets.keys()));

  const disconnects = yield* Queue.unbounded<number>();
  const ready = yield* Deferred.make<void>();
  let receive: (
    clientId: number,
    message: RpcMessage.FromClientEncoded,
  ) => Effect.Effect<void> = () => Effect.void;

  const dispatch = (
    socket: Cloudflare.WebSocket,
    clientId: number,
    request: RpcMessage.FromClientEncoded,
    kind: 'fresh' | 'replay' = 'fresh',
  ) =>
    Effect.gen(function* () {
      const rpc =
        request._tag === 'Request'
          ? group.requests.get(request.tag)
          : undefined;

      let effect = Effect.provideService(
        receive(clientId, { ...request }),
        InvocationKind,
        kind,
      );

      const value = connections.get(clientId);
      if (connection !== undefined && value && Option.isSome(value)) {
        effect = Effect.provideService(effect, connection.tag, value.value);
      }

      if (
        request._tag !== 'Request' ||
        !Rpc.isRpc(rpc) ||
        !RpcSchema.isStreamSchema(rpc.successSchema)
      ) {
        return yield* effect;
      }

      yield* store.start(clientId, request);

      return yield* Effect.provideService(
        effect,
        CheckpointStorage,
        makeStreamCheckpoint({
          get: store.getCheckpoint(clientId, request.id),
          put: (checkpoint) =>
            store.putCheckpoint(clientId, request.id, checkpoint),
          clear: store.end(clientId, request.id),
        }),
      );
    });

  const protocol: RpcServer.Protocol['Service'] = {
    run: (handler) =>
      Effect.sync(() => {
        receive = handler;
      }).pipe(
        Effect.andThen(Deferred.succeed(ready, undefined)),
        Effect.andThen(Effect.never),
      ),
    disconnects,
    send: (clientId, response) =>
      Effect.gen(function* () {
        const socket = sockets.get(clientId);
        if (!socket) return;
        if (response._tag === 'Chunk' && (yield* hasEnded(clientId, socket)))
          return;
        if (response._tag === 'Exit') {
          yield* store.end(clientId, response.requestId);
        }
        const encoded = parserFor(socket).encode(response);
        if (encoded !== undefined) socket.ws.send(encoded);
        if (response._tag === 'Exit') yield* hasEnded(clientId, socket);
      }),
    end: (clientId) =>
      Effect.sync(() => {
        const socket = sockets.get(clientId);
        unregister(clientId);
        socket?.ws.close(1000, 'RPC session ended');
      }),
    clientIds: Effect.sync(() => new Set(sockets.keys())),
    initialMessage: Effect.succeed(Option.none()),
    supportsAck: false,
    supportsTransferables: false,
    supportsSpanPropagation: true,
    supportsNotifications: true,
    codecFor: serialization.codecFor,
  };

  const runtime = ManagedRuntime.make(
    Layer.mergeAll(handlers, Layer.succeed(RpcServer.Protocol, protocol)),
  );
  runtime.runFork(RpcServer.make(group));

  const restored = runtime.runPromise(
    Deferred.await(ready).pipe(
      Effect.andThen(
        Effect.forEach(
          saved,
          ([socket, streams]) => {
            const clientId = clientIds.get(socket.ws);
            if (
              clientId === undefined ||
              sockets.get(clientId)?.ws !== socket.ws
            )
              return Effect.void;
            return Effect.forEach(
              streams,
              ({ request }) =>
                dispatch(
                  socket,
                  clientId,
                  request as RpcMessage.FromClientEncoded,
                  'replay',
                ),
              { discard: true },
            );
          },
          { discard: true },
        ),
      ),
    ),
  );

  return {
    fetch: Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest;

      const encoded =
        connection === undefined
          ? undefined
          : yield* connection
              .initial(request)
              .pipe(
                Effect.flatMap((value) =>
                  connection.schema
                    ? Schema.encodeUnknownEffect(connection.schema)(value).pipe(
                        Effect.orDie,
                      )
                    : Effect.succeed(value as unknown),
                ),
              );

      const [response, socket] = yield* Cloudflare.upgrade();
      const clientId = nextClientId(new Set(sockets.keys()));
      yield* store.connect(socket, clientId, encoded);
      register(socket, clientId, connectionValue(encoded));
      return response;
    }).pipe(
      Effect.catch((rejection: HttpServerResponse.HttpServerResponse) =>
        Effect.succeed(rejection),
      ),
    ),
    webSocketMessage: (
      socket: Cloudflare.WebSocket,
      data: string | ArrayBuffer,
    ) =>
      Effect.promise(async () => {
        await restored;
        const clientId = clientIds.get(socket.ws);
        if (clientId === undefined || sockets.get(clientId)?.ws !== socket.ws) {
          await runtime.runPromise(resumeLost(socket));
          return;
        }
        const bytes = typeof data === 'string' ? data : new Uint8Array(data);
        const messages = parserFor(socket).decode(bytes);

        await runtime.runPromise(
          Effect.forEach(
            messages,
            (message) => {
              const request = message as RpcMessage.FromClientEncoded;
              return request._tag === 'Interrupt'
                ? store
                    .end(clientId, request.requestId)
                    .pipe(Effect.andThen(dispatch(socket, clientId, request)))
                : dispatch(socket, clientId, request);
            },
            { discard: true },
          ),
        );
      }),
    webSocketClose: (
      socket: Cloudflare.WebSocket,
      code: number,
      reason: string,
    ) =>
      Effect.gen(function* () {
        yield* Effect.promise(() => restored);
        const clientId = clientIds.get(socket.ws);
        if (clientId !== undefined && sockets.get(clientId)?.ws === socket.ws) {
          unregister(clientId);
          yield* store.forget(clientId);
          yield* Queue.offer(disconnects, clientId);
        }
        yield* socket.close(code, reason);
      }),
  };
}, Effect.provide(RpcSerialization.layerJson));
