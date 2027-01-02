import { Context, Effect, Layer, Stream } from 'effect';
import { RpcClient, type Rpc, type RpcGroup } from 'effect/rpc';
import { Socket } from 'effect/socket';
import { makeRpcConnection, type RpcConnectionService } from './connection.ts';
import { withExitObservers } from '../../on-exit/index.ts';
import { resolveUrl } from './url.ts';
import { offeringKey } from '../key/index.ts';
import { serializationLayer } from '../serialization/index.ts';
import { ReopenWhen } from '../../reopen/index.ts';

export type { ConnectionStatus } from './connection.ts';

/** How a socket closed, as the browser reads it: its close code and reason. */
export interface SocketClose {
  readonly code: number;
  readonly reason: string;
}

/**
 * What `client` tells of each socket it opens, as it happens.
 *
 * A browser cannot read why a server refused a socket, only how the socket
 * closed. So a server that refuses one accepts it and closes it at once, with
 * a code of its own.
 */
export interface SocketWatch {
  /** The server sent the socket its first frame: it was not refused. */
  readonly answered?: (() => void) | undefined;
  /** The socket closed, with its code and reason. */
  readonly closed?: ((close: SocketClose) => void) | undefined;
}

/**
 * Opens one socket at a URL, offering subprotocols.
 *
 * `client` uses the global `WebSocket` unless given another, such as an
 * in-memory one that reaches a server in the same page.
 */
export type Dial = (
  url: string,
  protocols: Array<string> | undefined,
) => Socket.WebSocketLike;

const globalDial: Dial = (url, protocols) =>
  new globalThis.WebSocket(url, protocols);

export class RpcConnection
  extends /*#__PURE__*/ Context.Service<RpcConnection, RpcConnectionService>()(
    '@pkishorez/effect-cloudflare/RpcConnection',
  ) {}

const connectionLayer = /*#__PURE__*/ Layer.effect(
  RpcConnection,
  makeRpcConnection,
);

const rpcConnectionLayer = /*#__PURE__*/ Layer.effect(
  RpcClient.ConnectionHooks,
  /*#__PURE__*/ Effect.map(RpcConnection, ({ hooks }) => hooks),
).pipe(Layer.provideMerge(connectionLayer));

/** Stream of `connecting`, `connected` or `reconnecting`, primed with the current value. */
export const status = /*#__PURE__*/ Stream.unwrap(
  /*#__PURE__*/ Effect.map(
    RpcConnection,
    ({ connectionStatus }) => connectionStatus,
  ),
);

/** Runs `subscribe()` while connected and re-runs it after every reconnect. */
export const keepSubscribed = <A, E, R>(
  subscribe: () => Stream.Stream<A, E, R>,
): Stream.Stream<A, E, R | RpcConnection> =>
  Stream.unwrap(
    Effect.map(RpcConnection, ({ keepSubscribed }) =>
      keepSubscribed(subscribe),
    ),
  );

const open = (
  dial: Dial,
  at: string,
  protocols: Array<string> | undefined,
  watch: SocketWatch | undefined,
) => {
  const socket = dial(at, protocols);
  const { answered, closed } = watch ?? {};
  if (answered !== undefined)
    socket.addEventListener('message', () => answered(), { once: true });
  if (closed !== undefined)
    socket.addEventListener(
      'close',
      (event) =>
        closed({ code: event.code ?? 1006, reason: event.reason ?? '' }),
      { once: true },
    );
  return socket;
};

const socketLayer = (
  url: string | Effect.Effect<string>,
  protocols:
    | ReadonlyArray<string>
    | Effect.Effect<ReadonlyArray<string>>
    | undefined,
  watch: SocketWatch | undefined,
  dial: Dial,
) => {
  const resolved =
    typeof url === 'string'
      ? Effect.succeed(resolveUrl(url))
      : Effect.map(url, resolveUrl);
  let offered: Array<string> | undefined =
    protocols === undefined || Effect.isEffect(protocols)
      ? undefined
      : [...protocols];
  const address = Effect.isEffect(protocols)
    ? Effect.zipWith(resolved, protocols, (at, list) => {
        offered = [...list];
        return at;
      })
    : resolved;
  return Socket.layerWebSocket(Effect.interruptible(address)).pipe(
    Layer.provide(
      Layer.succeed(Socket.WebSocketConstructor)((at) =>
        open(dial, at, offered, watch),
      ),
    ),
  );
};

const reopening = (dial: Dial) => {
  let current: Socket.WebSocketLike | undefined;
  return {
    dial: (at: string, protocols: Array<string> | undefined) =>
      (current = dial(at, protocols)),
    layer: Layer.effectDiscard(
      Effect.gen(function* () {
        const { hooks } = yield* RpcConnection;
        const when = yield* ReopenWhen;
        yield* Effect.forkScoped(
          Stream.runForEach(when, () =>
            Effect.andThen(
              hooks.onDisconnect,
              Effect.sync(() => current?.close(1000)),
            ),
          ),
        );
      }),
    ),
  };
};

/** What a socket offers in `Sec-WebSocket-Protocol`, the one header a browser lets a WebSocket set. */
type Offer =
  | {
      /**
       * Subprotocols offered.
       *
       * An Effect is run before every connect, as `url` is.
       */
      readonly protocols?:
        | ReadonlyArray<string>
        | Effect.Effect<ReadonlyArray<string>>
        | undefined;
      readonly key?: undefined;
    }
  | {
      /**
       * The key a long-running `server` with the same `key` opens a socket for.
       *
       * An Effect is run before every connect, as `url` is, so a reconnect
       * offers the key the server holds now.
       */
      readonly key: string | Effect.Effect<string>;
      readonly protocols?: undefined;
    };

/**
 * The `RpcClient.Protocol` for `group` over a WebSocket speaking JSON, or
 * `binary`, with the connection tracked.
 *
 * Compose it with `Layer.provideMerge`: plain `Layer.provide` would hide
 * `RpcConnection` from your own code. The URL is absolute, or relative to
 * `location`, and is resolved only when the Layer is built.
 */
export const client = <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
  options: {
    /**
     * Where to connect.
     *
     * An Effect is run again before every connect, so a reconnect can carry
     * what has changed since, such as a fresh token.
     */
    readonly url: string | Effect.Effect<string>;
    /** Rides out drops instead of failing the client, `true` by default. */
    readonly retryTransientErrors?: boolean | undefined;
    /** Told of each socket's first frame in, and how it closed. */
    readonly watch?: SocketWatch | undefined;
    /** Opens each socket; else the `Socket.WebSocketConstructor` in context, else the global `WebSocket`. */
    readonly dial?: Dial | undefined;
    /**
     * Speaks Effect's SchemaBinary instead of JSON, for calls that carry bytes.
     *
     * Only a long-running `server` with `binary` too understands it.
     */
    readonly binary?: boolean | undefined;
  } & Offer,
): Layer.Layer<
  RpcClient.Protocol | RpcConnection | RpcClient.ConnectionHooks
> =>
  Layer.unwrap(
    Effect.map(Effect.serviceOption(Socket.WebSocketConstructor), (given) => {
      const { dial, layer } = reopening(
        options.dial ??
          (given._tag === 'Some'
            ? (url, protocols) => given.value(url, protocols)
            : globalDial),
      );
      return RpcClient.layerProtocolSocket({
        retryTransientErrors: options.retryTransientErrors ?? true,
      }).pipe(
        Layer.provide(
          Layer.mergeAll(
            socketLayer(
              options.url,
              options.key === undefined
                ? options.protocols
                : typeof options.key === 'string'
                  ? offeringKey(options.key)
                  : Effect.map(options.key, offeringKey),
              options.watch,
              dial,
            ),
            serializationLayer(options.binary),
          ),
        ),
        Layer.merge(layer),
        Layer.provideMerge(rpcConnectionLayer),
        withExitObservers(group),
      );
    }),
  );
