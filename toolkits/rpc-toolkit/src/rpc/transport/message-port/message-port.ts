import { Effect, Exit, Layer, Option, Queue, Schema, type Scope } from 'effect';
import { RpcClient, RpcServer } from 'effect/rpc';
import type { Rpc, RpcGroup, RpcMessage, RpcSerialization } from 'effect/rpc';
import { withExitObservers } from '../on-exit/index.ts';

/**
 * One end of a `MessageChannel`, or anything that speaks like it: a window,
 * a worker, or a port handed over in a `postMessage`. Only what the
 * Transport uses is named, so a Node `MessagePort` fits as a browser one does.
 */
export interface Port {
  readonly postMessage: (message: unknown) => void;
  readonly addEventListener: (
    type: 'message',
    listener: (event: { readonly data: unknown }) => void,
  ) => void;
  readonly removeEventListener: (
    type: 'message',
    listener: (event: { readonly data: unknown }) => void,
  ) => void;
  readonly start?: () => void;
}

/**
 * Messages cross a port by structured clone, so each value is written as
 * JSON would write it, the same as the websocket and http Transports. A
 * relay can then pass a message on to either of them untouched.
 */
const codecFor = Schema.toCodecJson as unknown as RpcSerialization.CodecFor;

const encodeDied = Schema.encodeSync(
  codecFor(Schema.Exit(Schema.Void, Schema.Never, Schema.Defect())),
);

const FROM_CLIENT = new Set(['Request', 'Ack', 'Interrupt', 'Ping', 'Eof']);

const FROM_SERVER = new Set([
  'Chunk',
  'Exit',
  'Defect',
  'Pong',
  'ClientProtocolError',
]);

const tagged =
  <A>(tags: ReadonlySet<string>) =>
  (data: unknown): data is A =>
    typeof data === 'object' &&
    data !== null &&
    '_tag' in data &&
    typeof data._tag === 'string' &&
    tags.has(data._tag);

const isFromClient = tagged<RpcMessage.FromClientEncoded>(FROM_CLIENT);

const isFromServer = tagged<RpcMessage.FromServerEncoded>(FROM_SERVER);

/**
 * Every message the port receives that `accepts`, in order, until the scope
 * closes. Anything else is dropped: the other side of a port may be code the
 * app did not write.
 */
const messagesOf = <A>(port: Port, accepts: (data: unknown) => data is A) =>
  Effect.gen(function* () {
    const queue = yield* Queue.unbounded<A>();
    const listener = (event: { readonly data: unknown }) => {
      if (accepts(event.data)) Queue.offerUnsafe(queue, event.data);
    };
    yield* Effect.acquireRelease(
      Effect.sync(() => {
        port.addEventListener('message', listener);
        port.start?.();
      }),
      () => Effect.sync(() => port.removeEventListener('message', listener)),
    );
    return queue;
  });

const post = (port: Port, message: unknown) =>
  Effect.sync(() => port.postMessage(message));

/**
 * The `RpcClient.Protocol` over `port`: each call goes out as one message,
 * each answer comes back as one. Build the client on top with
 * `RpcClient.make(group)`.
 */
export const client = <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
  port: Port,
): Layer.Layer<RpcClient.Protocol> =>
  withExitObservers(group)(
    Layer.effect(
      RpcClient.Protocol,
      RpcClient.Protocol.make(
        Effect.fnUntraced(function* (writeResponse, clientIds) {
          const answers = yield* messagesOf(port, isFromServer);
          yield* Effect.forkScoped(
            Effect.forever(
              Effect.flatMap(Queue.take(answers), (answer) =>
                Effect.forEach(
                  Array.from(clientIds),
                  (id) => writeResponse(id, answer),
                  { discard: true },
                ),
              ),
            ),
          );
          return {
            send: (_clientId, request) => post(port, request),
            supportsAck: true,
            supportsTransferables: false,
            codecFor,
          };
        }),
      ),
    ),
  );

const serverProtocol = (port: Port) =>
  RpcServer.Protocol.make(
    Effect.fnUntraced(function* (writeRequest) {
      const CLIENT = 0;
      const requests = yield* messagesOf(port, isFromClient);
      yield* Effect.forkScoped(
        Effect.forever(
          Effect.flatMap(Queue.take(requests), (request) =>
            writeRequest(CLIENT, request),
          ),
        ),
      );
      return {
        disconnects: yield* Queue.unbounded<number>(),
        send: (_clientId, response) => post(port, response),
        end: () => Effect.void,
        clientIds: Effect.succeed(new Set([CLIENT])),
        initialMessage: Effect.succeed(Option.none()),
        supportsAck: true,
        supportsTransferables: false,
        supportsSpanPropagation: true,
        supportsNotifications: false,
        codecFor,
      };
    }),
  );

/**
 * Serves `group` over `port` from its handlers, for as long as the Layer is
 * held. The other end calls it with `client(group, port)`.
 */
export const server = <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
  port: Port,
): Layer.Layer<
  never,
  never,
  Rpc.ToHandler<Rpcs> | Rpc.Middleware<Rpcs> | Rpc.ServicesServer<Rpcs>
> =>
  RpcServer.layer(group).pipe(
    Layer.provide(Layer.effect(RpcServer.Protocol, serverProtocol(port))),
  );

/**
 * Passes every call that arrives on `port` to `protocol`, and every answer
 * back, without reading either: the side holding the port needs no schema
 * of the calls, only a protocol that speaks JSON as this one does, such as
 * the websocket or http Transport's. It runs until its scope closes, which
 * ends every call still open.
 */
export const relay = (
  port: Port,
  protocol: RpcClient.Protocol['Service'],
): Effect.Effect<void, never, Scope.Scope> =>
  Effect.gen(function* () {
    const CLIENT = Number.MAX_SAFE_INTEGER;
    const calls = yield* messagesOf(port, isFromClient);
    yield* Effect.forkScoped(
      protocol.run(CLIENT, (answer) => post(port, answer)),
    );
    yield* Effect.forkScoped(
      Effect.forever(
        Effect.flatMap(Queue.take(calls), (call) =>
          protocol.send(CLIENT, call).pipe(
            Effect.catch((error) =>
              call._tag === 'Request'
                ? post(port, {
                    _tag: 'Exit',
                    requestId: call.id,
                    exit: encodeDied(Exit.die(String(error))),
                  })
                : Effect.void,
            ),
          ),
        ),
      ),
    );
  });
