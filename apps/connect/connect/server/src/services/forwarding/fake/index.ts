import { Effect, Layer, Stream } from 'effect';
import {
  FetchHttpClient,
  HttpBody,
  HttpClient,
  HttpClientRequest,
  HttpMethod,
  HttpServerResponse,
} from 'effect/http';
import type { HttpServerRequest } from 'effect/http';
import { Socket } from 'effect/socket';
import { Forwarding } from '../contract/index.ts';
import type { ForwardedTo } from '../contract/index.ts';

const HOP_BY_HOP = new Set([
  'connection',
  'host',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'proxy-connection',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

const TOLD_OF_THE_PACKED_BODY = new Set(['content-encoding', 'content-length']);

const unpackedByFetch = (headers: Readonly<Record<string, string>>) =>
  headers['content-encoding'] === undefined
    ? HOP_BY_HOP
    : new Set([...HOP_BY_HOP, ...TOLD_OF_THE_PACKED_BODY]);

const kept = (
  headers: Readonly<Record<string, string>>,
  dropped: ReadonlySet<string>,
) =>
  Object.fromEntries(
    Object.entries(headers).filter(([name]) => !dropped.has(name)),
  );

const notAnswered = HttpServerResponse.text('The App did not answer', {
  status: 502,
});

const closeEvent = (error: Socket.SocketError) =>
  error.reason._tag === 'SocketCloseError'
    ? new Socket.CloseEvent(error.reason.code, error.reason.closeReason)
    : new Socket.CloseEvent(1011, 'The App closed the connection');

const relay = (from: Socket.Reader, to: Socket.Writer) =>
  from.pull.pipe(
    Effect.flatMap(to.writeAll),
    Effect.forever,
    Effect.catch((error) => to.write(closeEvent(error))),
  );

const forwardSocket = (
  request: HttpServerRequest.HttpServerRequest,
  url: string,
) =>
  Effect.gen(function* () {
    const protocols = (request.headers['sec-websocket-protocol'] ?? '')
      .split(',')
      .map((one) => one.trim())
      .filter((one) => one !== '');
    const app = yield* Socket.makeWebSocket(`ws${url.slice('http'.length)}`, {
      protocols,
    });
    const fromApp = yield* Effect.exit(app.reader);
    if (fromApp._tag === 'Failure') return notAnswered;
    const toApp = yield* app.writer;
    const person = yield* request.upgrade;
    const fromPerson = yield* person.reader;
    const toPerson = yield* person.writer;
    yield* Effect.raceFirst(
      relay(fromApp.value, toPerson),
      relay(fromPerson, toApp),
    );
    return HttpServerResponse.empty();
  }).pipe(
    Effect.scoped,
    Effect.catch(() => Effect.succeed(notAnswered)),
  );

const forwardHttp = (
  request: HttpServerRequest.HttpServerRequest,
  url: string,
  prefix: string,
) =>
  Effect.gen(function* () {
    const { method } = request;
    if (!HttpMethod.isHttpMethod(method))
      return HttpServerResponse.empty({ status: 405 });
    const hasBody = method !== 'GET' && method !== 'HEAD';
    const answer = yield* HttpClient.execute(
      HttpClientRequest.make(method)(url, {
        headers: {
          ...kept(request.headers, HOP_BY_HOP),
          'x-forwarded-prefix': prefix,
        },
        ...(hasBody
          ? {
              body: HttpBody.stream(
                request.stream,
                request.headers['content-type'],
              ),
            }
          : {}),
      }),
    );
    const body = answer.stream.pipe(
      Stream.catchReason(
        'HttpClientError',
        'EmptyBodyError',
        () => Stream.empty,
      ),
    );
    return HttpServerResponse.stream(body, {
      status: answer.status,
      headers: kept(answer.headers, unpackedByFetch(answer.headers)),
    });
  }).pipe(Effect.catch(() => Effect.succeed(notAnswered)));

const isUpgrade = (request: HttpServerRequest.HttpServerRequest) =>
  request.headers['upgrade']?.toLowerCase() === 'websocket';

export const relayForwardingLayer = Layer.effect(Forwarding)(
  Effect.gen(function* () {
    const context = yield* Effect.context<
      HttpClient.HttpClient | Socket.WebSocketConstructor
    >();
    return {
      forward: (request, { host, port, path, prefix }: ForwardedTo) => {
        const url = `http://${host}:${port}${path}`;
        const forwarded: Effect.Effect<
          HttpServerResponse.HttpServerResponse,
          never,
          HttpClient.HttpClient | Socket.WebSocketConstructor
        > = isUpgrade(request)
          ? forwardSocket(request, url)
          : forwardHttp(request, url, prefix);
        return Effect.provideContext(forwarded, context);
      },
    };
  }),
).pipe(Layer.provide(FetchHttpClient.layer));
