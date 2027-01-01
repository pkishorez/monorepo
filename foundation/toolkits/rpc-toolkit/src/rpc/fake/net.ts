import {
  Context,
  Effect,
  Exit,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import type { Scope } from 'effect';
import {
  FetchHttpClient,
  Headers,
  HttpEffect,
  HttpServer,
  HttpServerRequest,
} from 'effect/http';
import type { HttpMiddleware, HttpServerResponse } from 'effect/http';
import { NetAddress } from 'effect/net';
import { Socket } from 'effect/socket';
import { Fake } from '@kestack/kabuki/fake';

type App = Effect.Effect<
  HttpServerResponse.HttpServerResponse,
  unknown,
  HttpServerRequest.HttpServerRequest | Scope.Scope
>;

export class Net extends Context.Service<
  Net,
  {
    readonly serve: (
      host: string,
      app: App,
    ) => Effect.Effect<void, never, Scope.Scope>;
  }
>()('RpcToolkit/fake/Net') {}

const State = Schema.Struct({
  serving: Schema.Array(Schema.String),
  cut: Schema.Array(Schema.String),
  held: Schema.Array(Schema.String),
  waiting: Schema.Array(Schema.String),
});

type State = typeof State.Type;

const Host = Schema.Struct({ host: Schema.String });

const without = (list: ReadonlyArray<string>, host: string) =>
  list.filter((one) => one !== host);

type Listener = (event: Socket.WebSocketEvent) => void;

class SocketEnd implements Socket.WebSocketLike {
  readyState = 0;
  protocol = '';
  binaryType = 'arraybuffer';
  peer: SocketEnd | undefined;
  private readonly listeners = new Map<
    string,
    Set<{ readonly listener: Listener; readonly once: boolean }>
  >();

  addEventListener(
    type: 'open' | 'message' | 'error' | 'close',
    listener: Listener,
    options?: { readonly once?: boolean },
  ) {
    const all = this.listeners.get(type) ?? new Set();
    all.add({ listener, once: options?.once === true });
    this.listeners.set(type, all);
  }

  removeEventListener(type: string, listener: Listener) {
    const all = this.listeners.get(type);
    for (const one of all ?? [])
      if (one.listener === listener) all?.delete(one);
  }

  emit(type: string, event: Socket.WebSocketEvent) {
    const all = this.listeners.get(type);
    for (const one of all ?? []) {
      if (one.once) all?.delete(one);
      one.listener({ type, ...event });
    }
  }

  open(protocol: string) {
    this.readyState = 1;
    this.protocol = protocol;
    this.emit('open', {});
  }

  send(data: string | Uint8Array<ArrayBuffer>) {
    const peer = this.peer;
    if (this.readyState !== 1 || peer === undefined) return;
    queueMicrotask(() => peer.emit('message', { data }));
  }

  close(code = 1000, reason = '') {
    if (this.readyState >= 2) return;
    this.ended(code, reason);
    this.peer?.ended(code, reason);
  }

  refuse() {
    if (this.readyState >= 2) return;
    this.readyState = 3;
    queueMicrotask(() => {
      this.emit('error', {});
      this.emit('close', { code: 1006, reason: '' });
    });
  }

  private ended(code: number, reason: string) {
    if (this.readyState >= 2) return;
    this.readyState = 3;
    queueMicrotask(() => this.emit('close', { code, reason }));
  }
}

const hungUp = (end: SocketEnd) =>
  Effect.callback<undefined>((resume) => {
    const done = () => resume(Effect.succeed(undefined));
    if (end.readyState >= 2) return done();
    end.addEventListener('close', done);
    return Effect.sync(() => end.removeEventListener('close', done));
  });

const protocolsOf = (
  options: Socket.WebSocketConstructorOptions | undefined,
): ReadonlyArray<string> => {
  if (options === undefined) return [];
  if (typeof options === 'string') return [options];
  if (Array.isArray(options)) return options;
  return protocolsOf(options.protocols);
};

const upgradeable = (
  url: string,
  protocols: ReadonlyArray<string>,
  upgrade: () => Effect.Effect<Socket.Socket>,
): HttpServerRequest.HttpServerRequest =>
  Object.create(HttpServerRequest.fromWeb(new Request(url)), {
    headers: {
      value: Headers.fromInput({
        upgrade: 'websocket',
        connection: 'Upgrade',
        'sec-websocket-protocol': protocols.join(', '),
      }),
    },
    upgrade: { get: upgrade },
    upgradeWith: { value: upgrade },
  });

const unreachable = (url: string) =>
  new TypeError(`Failed to fetch: nothing answers at ${url}`);

interface Served {
  readonly app: App;
  readonly context: Context.Context<never>;
  readonly web: (request: Request) => Promise<Response>;
}

export const net = Fake.make({
  name: 'net',
  state: State,
  initial: { serving: [], cut: [], held: [], waiting: [] },
  controls: {
    Cut: Fake.control(
      State,
      Host.annotate({
        title: 'Cuts the line',
        description:
          'Cuts the line to host, as a server that is down or a computer that went offline: nothing reaches it, and its open sockets close.',
      }),
      ({ host }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          cut: [...without(now.cut, host), host],
        })),
    ),
    Restore: Fake.control(
      State,
      Host.annotate({
        title: 'Gives the line back',
        description: 'Gives the line to host back.',
      }),
      ({ host }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          cut: without(now.cut, host),
        })),
    ),
    HoldAnswers: Fake.control(
      State,
      Host.annotate({
        title: 'Makes every answer wait',
        description:
          'Keeps every request and socket to host waiting, as a slow network does, until it lets them go.',
      }),
      ({ host }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          held: [...without(now.held, host), host],
        })),
    ),
    LetAnswersGo: Fake.control(
      State,
      Host.annotate({
        title: 'Lets the answers come',
        description:
          'Lets the requests and sockets to host go on, and answers at once again.',
      }),
      ({ host }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          held: without(now.held, host),
        })),
    ),
  },
  layer: (state) =>
    Layer.unwrap(
      Effect.gen(function* () {
        const served = new Map<string, Served>();
        const sockets = new Set<{
          readonly host: string;
          readonly end: SocketEnd;
        }>();
        const scope = yield* Effect.scope;
        const context = yield* Effect.context<never>();

        const waited = (host: string) =>
          Effect.acquireUseRelease(
            SubscriptionRef.update(state, (now) => ({
              ...now,
              waiting: [...now.waiting, host],
            })),
            () => Fake.until(state, ({ held }) => !held.includes(host)),
            () =>
              SubscriptionRef.update(state, (now) => {
                const at = now.waiting.indexOf(host);
                return {
                  ...now,
                  waiting: now.waiting.filter((_, each) => each !== at),
                };
              }),
          );

        const reached = ({ host, hostname }: URL) =>
          Effect.gen(function* () {
            for (const one of new Set([host, hostname])) {
              const { held } = yield* SubscriptionRef.get(state);
              if (held.includes(one)) yield* waited(one);
            }
            const { cut } = yield* SubscriptionRef.get(state);
            return cut.includes(hostname) || cut.includes(host)
              ? undefined
              : served.get(host);
          });

        const fetch = (input: RequestInfo | URL, init?: RequestInit) => {
          const request = new Request(input, init);
          return Effect.runPromiseWith(context)(reached(new URL(request.url)), {
            signal: request.signal,
          }).then((server) => {
            if (server === undefined) throw unreachable(request.url);
            return server.web(request);
          });
        };

        const connect = (
          url: string,
          protocols: ReadonlyArray<string>,
          client: SocketEnd,
          server: SocketEnd,
        ) =>
          Effect.gen(function* () {
            const dialed = new URL(url);
            const there = yield* Effect.raceFirst(
              reached(dialed),
              hungUp(client),
            );
            if (there === undefined) return client.refuse();
            const open = { done: false };
            const socket = { host: dialed.hostname, end: client };
            const request = upgradeable(
              url.replace(/^ws/, 'http'),
              protocols,
              () =>
                Effect.sync(() => {
                  open.done = true;
                  server.readyState = 1;
                  sockets.add(socket);
                  client.open(protocols[0] ?? '');
                }).pipe(
                  Effect.andThen(
                    Socket.fromWebSocket(Effect.succeed(server), {
                      disableReconnects: true,
                    }),
                  ),
                ),
            );
            const exit = yield* Effect.exit(
              Effect.scoped(there.app).pipe(
                Effect.provideContext(there.context),
                Effect.provideService(
                  HttpServerRequest.HttpServerRequest,
                  request,
                ),
              ),
            );
            sockets.delete(socket);
            if (!open.done || Exit.isFailure(exit)) client.refuse();
            else client.close();
          });

        const dial = (
          url: string,
          options?: Socket.WebSocketConstructorOptions,
        ): Socket.WebSocketLike => {
          const client = new SocketEnd();
          const server = new SocketEnd();
          client.peer = server;
          server.peer = client;
          Effect.runForkWith(context)(
            Effect.forkIn(
              connect(url, protocolsOf(options), client, server),
              scope,
            ),
          );
          return client;
        };

        yield* Effect.forkIn(
          Stream.runForEach(SubscriptionRef.changes(state), ({ cut }) =>
            Effect.sync(() => {
              for (const socket of sockets)
                if (cut.includes(socket.host)) {
                  sockets.delete(socket);
                  socket.end.close(1006, 'The line was cut');
                }
            }),
          ),
          scope,
        );

        const serve = (host: string, app: App) =>
          Effect.gen(function* () {
            const context = yield* Effect.context<never>();
            served.set(host, {
              app,
              context,
              web: HttpEffect.toWebHandlerWith(context)(
                app as Effect.Effect<
                  HttpServerResponse.HttpServerResponse,
                  unknown,
                  never
                >,
              ),
            });
            yield* Effect.acquireRelease(
              SubscriptionRef.update(state, (now) => ({
                ...now,
                serving: [...without(now.serving, host), host],
              })),
              () =>
                Effect.andThen(
                  Effect.sync(() => served.delete(host)),
                  SubscriptionRef.update(state, (now) => ({
                    ...now,
                    serving: without(now.serving, host),
                  })),
                ),
            );
          });

        return Layer.mergeAll(
          Layer.succeed(Net)({ serve }),
          Layer.succeed(FetchHttpClient.Fetch)(
            fetch as typeof globalThis.fetch,
          ),
          Layer.succeed(Socket.WebSocketConstructor)(dial),
        );
      }),
    ),
});

/**
 * What a program on the fake network is given, as a computer gives a
 * process its network: serving, fetching and opening a WebSocket.
 */
export const netServices = [
  Net,
  FetchHttpClient.Fetch,
  Socket.WebSocketConstructor,
] as const;

export const netHttpServerLayer = (
  ip: string,
  port = 80,
): Layer.Layer<HttpServer.HttpServer, never, Net> =>
  Layer.effect(HttpServer.HttpServer)(
    Effect.gen(function* () {
      const { serve } = yield* Net;
      const host = port === 80 ? ip : `${ip}:${port}`;
      return HttpServer.make({
        serve: (app, middleware?: HttpMiddleware.HttpMiddleware) =>
          serve(
            host,
            middleware === undefined ? app : (middleware(app) as App),
          ),
        address: NetAddress.inetAddressFromIpStringUnsafe(ip, port),
      });
    }),
  );
