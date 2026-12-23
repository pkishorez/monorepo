import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { NodeHttpServer } from '@effect/platform-node';
import { Context, Effect, Exit, Layer, Stream } from 'effect';
import type { Scope } from 'effect';
import {
  FetchHttpClient,
  HttpRouter,
  HttpServer,
  HttpServerRequest,
  HttpServerResponse,
} from 'effect/http';
import { Socket } from 'effect/socket';
import { describe, expect, it } from 'vitest';
import { Processes } from '@kestack/cli-platform';
import { processesLayer } from '@kestack/cli-platform/node';
import { FakeWorld } from '@kestack/kabuki/fake';
import { net, netHttpServerLayer } from '@kestack/rpc-toolkit/rpc/fake';
import type { Net } from '@kestack/rpc-toolkit/rpc/fake';
import { Forwarding } from '../contract/index.ts';
import { relayForwardingLayer } from '../fake/index.ts';
import { nodeForwardingLayer } from '../real/index.ts';

interface Place {
  readonly host: string;
  readonly port: number;
}

type Given = Forwarding | Socket.WebSocketConstructor;

interface Subject<R> {
  readonly layer: Layer.Layer<Given | R>;
  readonly serve: (
    routes: Routes,
    as: 'app' | 'front',
  ) => Effect.Effect<Place, never, Scope.Scope | Given | R>;
  readonly nobody: Effect.Effect<Place>;
}

const PREFIX = '/apps/echo';
const DOWN = '/apps/down';

const echoSocket = Effect.gen(function* () {
  const request = yield* HttpServerRequest.HttpServerRequest;
  const socket = yield* request.upgrade;
  const reader = yield* socket.reader;
  const writer = yield* socket.writer;
  yield* writer.write(
    JSON.stringify({
      prefix: request.headers['x-forwarded-prefix'] ?? null,
      protocol: request.headers['sec-websocket-protocol'] ?? null,
    }),
  );
  while (true) {
    const frames = yield* reader.pull;
    if (frames.includes('bye'))
      return yield* writer.write(new Socket.CloseEvent(4000, 'bye'));
    yield* writer.writeAll(frames);
  }
}).pipe(Effect.scoped, Effect.ignore, Effect.as(HttpServerResponse.empty()));

const appRoutes = Layer.mergeAll(
  HttpRouter.add(
    'GET',
    '/hello',
    Effect.map(HttpServerRequest.HttpServerRequest, (request) =>
      HttpServerResponse.jsonUnsafe({
        url: request.url,
        prefix: request.headers['x-forwarded-prefix'] ?? null,
      }),
    ),
  ),
  HttpRouter.add(
    'POST',
    '/echo',
    Effect.flatMap(HttpServerRequest.HttpServerRequest, (request) =>
      Effect.map(request.text, (text) => HttpServerResponse.text(text)),
    ),
  ),
  HttpRouter.add(
    'GET',
    '/packed',
    Effect.succeed(
      HttpServerResponse.uint8Array(gzipSync('squashed'), {
        contentType: 'text/plain',
        headers: { 'content-encoding': 'gzip' },
      }).pipe(
        HttpServerResponse.setCookiesUnsafe([
          ['a', '1'],
          ['b', '2'],
        ]),
      ),
    ),
  ),
  HttpRouter.add(
    'GET',
    '/film',
    Effect.map(HttpServerRequest.HttpServerRequest, ({ url, headers }) =>
      HttpServerResponse.text('345', {
        status: 206,
        headers: {
          etag: '"film"',
          'access-control-allow-origin': '*',
          'content-range': 'bytes 3-5/10',
          'x-asked': `${headers['range']} ${url}`,
        },
      }),
    ),
  ),
  HttpRouter.add(
    'GET',
    '/endless',
    Effect.succeed(
      HttpServerResponse.stream(
        Stream.concat(
          Stream.succeed(new TextEncoder().encode('first')),
          Stream.never,
        ),
      ),
    ),
  ),
  HttpRouter.add('GET', '/ws', echoSocket),
);

const frontRoutes = (app: Place, nobody: Place) =>
  HttpRouter.add(
    '*',
    '/apps/*',
    Effect.gen(function* () {
      const request = yield* HttpServerRequest.HttpServerRequest;
      const prefix = request.url.startsWith(DOWN) ? DOWN : PREFIX;
      const to = prefix === DOWN ? nobody : app;
      return yield* (yield* Forwarding).forward(request, {
        ...to,
        path: request.url.slice(prefix.length) || '/',
        prefix,
      });
    }),
  );

type Routes = Layer.Layer<
  never,
  never,
  Layer.Services<typeof appRoutes | ReturnType<typeof frontRoutes>>
>;

const front = <R>(subject: Subject<R>) =>
  Effect.gen(function* () {
    const app = yield* subject.serve(appRoutes, 'app');
    const nobody = yield* subject.nobody;
    const { host, port } = yield* subject.serve(
      frontRoutes(app, nobody),
      'front',
    );
    return `${host}:${port}`;
  });

const ask = (url: string, init?: RequestInit) =>
  Effect.gen(function* () {
    const fetch = yield* FetchHttpClient.Fetch;
    const answer = yield* Effect.promise(() => fetch(url, init));
    return {
      status: answer.status,
      headers: answer.headers,
      text: yield* Effect.promise(() => answer.text()),
    };
  });

const opened = (url: string, protocols?: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const socket = yield* Socket.makeWebSocket(
      url,
      protocols === undefined ? {} : { protocols: [...protocols] },
    );
    const reader = yield* socket.reader;
    const writer = yield* socket.writer;
    const hello = JSON.parse(String((yield* reader.pull)[0]));
    return { reader, writer, hello };
  });

const run = <A, R>(
  subject: Subject<R>,
  test: (at: string) => Effect.Effect<A, unknown, Scope.Scope | Given>,
) =>
  Effect.runPromise(
    Effect.flatMap(front(subject), test).pipe(
      Effect.scoped,
      Effect.provide(subject.layer),
    ),
  );

const keepsTheContract = <R>(subject: Subject<R>) => {
  it('forwards a request with its prefix taken off and told', () =>
    run(subject, (at) =>
      Effect.gen(function* () {
        const hello = yield* ask(`http://${at}${PREFIX}/hello?x=1`);
        expect(hello.status).toBe(200);
        expect(JSON.parse(hello.text)).toEqual({
          url: '/hello?x=1',
          prefix: PREFIX,
        });
      }),
    ));

  it('forwards a body, and gives back what the App answers', () =>
    run(subject, (at) =>
      Effect.gen(function* () {
        const echoed = yield* ask(`http://${at}${PREFIX}/echo`, {
          method: 'POST',
          body: 'ping',
        });
        expect([echoed.status, echoed.text]).toEqual([200, 'ping']);
        expect((yield* ask(`http://${at}${PREFIX}/nothing`)).status).toBe(404);
      }),
    ));

  it('forwards the range of a file asked for, and its answer as it was', () =>
    run(subject, (at) =>
      Effect.gen(function* () {
        const film = `http://${at}${PREFIX}/film?key=a%2Fb`;
        const asked = { headers: { range: 'bytes=3-5' } };
        const part = yield* ask(film, asked);
        expect([part.status, part.text]).toEqual([206, '345']);
        expect(Object.fromEntries(part.headers)).toMatchObject({
          etag: '"film"',
          'access-control-allow-origin': '*',
          'content-length': '3',
          'content-range': 'bytes 3-5/10',
          'x-asked': 'bytes=3-5 /film?key=a%2Fb',
        });
        const head = yield* ask(film, { ...asked, method: 'HEAD' });
        expect([head.status, head.text]).toEqual([206, '']);
        expect(head.headers.get('content-length')).toBe('3');
      }),
    ));

  it('gives a body on as it comes, before it ends', () =>
    run(subject, (at) =>
      Effect.gen(function* () {
        const fetch = yield* FetchHttpClient.Fetch;
        const stop = new AbortController();
        const answer = yield* Effect.promise(() =>
          fetch(`http://${at}${PREFIX}/endless`, { signal: stop.signal }),
        );
        const reader = answer.body?.getReader();
        const first = yield* Effect.promise(async () => reader?.read());
        expect(new TextDecoder().decode(first?.value)).toBe('first');
        yield* Effect.promise(async () => reader?.cancel());
        stop.abort();
      }),
    ));

  it('answers 502 when nothing listens there', () =>
    run(subject, (at) =>
      Effect.gen(function* () {
        expect((yield* ask(`http://${at}${DOWN}/hello`)).status).toBe(502);
      }),
    ));

  it('relays WebSocket messages both ways, and how the App closed it', () =>
    run(subject, (at) =>
      Effect.gen(function* () {
        const { reader, writer, hello } = yield* opened(
          `ws://${at}${PREFIX}/ws`,
          ['rpc'],
        );
        expect(hello.protocol).toBe('rpc');
        yield* writer.write('hello');
        expect(yield* reader.pull).toEqual(['hello']);
        yield* writer.write('bye');
        expect(yield* Effect.exit(reader.pull)).toMatchObject(
          Exit.fail({ reason: { _tag: 'SocketCloseError', code: 4000 } }),
        );
      }),
    ));

  it('refuses a WebSocket when nothing listens there', () =>
    run(subject, (at) =>
      Effect.gen(function* () {
        const socket = yield* Socket.makeWebSocket(`ws://${at}${DOWN}/ws`);
        expect((yield* Effect.exit(socket.reader))._tag).toBe('Failure');
      }),
    ));
};

const hostAndPort = (address: string) => {
  const { hostname, port } = new URL(address);
  return { host: hostname, port: Number(port) };
};

const real: Subject<never> = {
  layer: Layer.mergeAll(
    nodeForwardingLayer,
    Socket.layerWebSocketConstructorGlobal,
  ),
  serve: (routes) =>
    Effect.gen(function* () {
      const node = yield* Layer.build(
        NodeHttpServer.layer(createServer, { host: '127.0.0.1', port: 0 }),
      );
      yield* Layer.build(
        HttpRouter.serve(routes, { disableListenLog: true }).pipe(
          Layer.provide(Layer.succeedContext(node)),
        ),
      );
      return hostAndPort(
        HttpServer.formatAddress(
          Context.get(node, HttpServer.HttpServer).address,
        ),
      );
    }).pipe(Effect.orDie),
  nobody: Effect.flatMap(Processes, ({ host, freePort }) =>
    Effect.map(freePort, (port) => ({ host, port })),
  ).pipe(Effect.provide(processesLayer)),
};

const HOSTS = { app: '10.0.0.9', front: '10.0.0.3' } as const;

const fake: Subject<Net> = {
  layer: Layer.provideMerge(relayForwardingLayer, FakeWorld.make([net]).layer),
  serve: (routes, as) =>
    Effect.gen(function* () {
      const place = { host: HOSTS[as], port: as === 'app' ? 4100 : 80 };
      yield* Layer.build(
        HttpRouter.serve(routes, { disableListenLog: true }).pipe(
          Layer.provide(netHttpServerLayer(place.host, place.port)),
        ),
      );
      return place;
    }),
  nobody: Effect.succeed({ host: HOSTS.app, port: 4999 }),
};

describe('real', () => {
  keepsTheContract(real);

  it('keeps every Set-Cookie, and the App’s compressed bytes as they were', () =>
    run(real, (at) =>
      Effect.gen(function* () {
        const packed = yield* ask(`http://${at}${PREFIX}/packed`);
        expect(packed.headers.get('content-encoding')).toBe('gzip');
        expect(packed.headers.getSetCookie()).toHaveLength(2);
        expect(packed.text).toBe('squashed');
      }),
    ));

  it('gives a WebSocket upgrade to the App with its headers, the prefix told', () =>
    run(real, (at) =>
      Effect.gen(function* () {
        const { hello } = yield* opened(`ws://${at}${PREFIX}/ws`);
        expect(hello.prefix).toBe(PREFIX);
      }),
    ));
});

describe('fake', () => {
  keepsTheContract(fake);
});
