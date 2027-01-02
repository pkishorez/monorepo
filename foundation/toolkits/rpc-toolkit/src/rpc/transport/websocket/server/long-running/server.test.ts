import { createServer } from 'node:http';
import { NodeHttpServer } from '@effect/platform-node';
import {
  Context,
  Effect,
  Exit,
  Fiber,
  Layer,
  Queue,
  Schema,
  Stream,
} from 'effect';
import type { Scope } from 'effect';
import { HttpRouter, HttpServer, HttpServerResponse } from 'effect/http';
import { Rpc, RpcClient, RpcGroup } from 'effect/rpc';
import { describe, expect, it, vi } from 'vitest';
import { client } from '../../client/index.ts';
import type { Dial } from '../../client/index.ts';
import { server } from './server.ts';

const Hello = Rpc.make('Hello', {
  payload: { name: Schema.String },
  success: Schema.String,
});
const Greetings = RpcGroup.make(Hello);
const handlers = Greetings.toLayer({
  Hello: ({ name }) => Effect.succeed(`Hello, ${name}`),
});

const KEY = 'the-right-key';

const opened: Array<WebSocket> = [];
const recording: Dial = (url, protocols) => {
  const socket = new globalThis.WebSocket(url, protocols);
  opened.push(socket);
  return socket;
};

const listeningTo = (
  routes: Layer.Layer<never, never, HttpRouter.HttpRouter>,
) =>
  Effect.gen(function* () {
    const served = yield* Layer.build(
      HttpRouter.serve(routes, {
        disableLogger: true,
        disableListenLog: true,
      }).pipe(
        Layer.provideMerge(
          NodeHttpServer.layer(createServer, { host: '127.0.0.1', port: 0 }),
        ),
      ),
    );
    const address = HttpServer.formatAddress(
      Context.get(served, HttpServer.HttpServer).address,
    );
    return `${address}/rpc`;
  });

const listening = listeningTo(
  server(Greetings, handlers, { path: '/rpc', key: KEY }),
);

const hello = (url: string, key: string | undefined) =>
  Effect.flatMap(RpcClient.make(Greetings), (greetings) =>
    greetings.Hello({ name: 'Ada' }),
  ).pipe(
    Effect.provide(
      client(Greetings, {
        url,
        dial: recording,
        retryTransientErrors: false,
        ...(key === undefined ? {} : { key }),
      }),
    ),
  );

const run = <A, E>(test: (url: string) => Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(
    Effect.scoped(Effect.flatMap(listening, test)).pipe(
      Effect.timeout('5 seconds'),
    ),
  );

describe('long-running server', () => {
  it('answers a client that offers its key', () =>
    run((url) =>
      Effect.map(hello(url, KEY), (answer) =>
        expect(answer).toBe('Hello, Ada'),
      ),
    ));

  it('opens the socket with kestack-rpc, never the key', () =>
    run((url) =>
      Effect.map(hello(url, KEY), () =>
        expect(opened.at(-1)?.protocol).toBe('kestack-rpc'),
      ),
    ));

  it('refuses a client that offers another key', () =>
    run((url) =>
      Effect.map(Effect.exit(hello(url, 'a-wrong-key')), (exit) =>
        expect(Exit.isFailure(exit)).toBe(true),
      ),
    ));

  it('refuses a client that offers no key', () =>
    run((url) =>
      Effect.map(Effect.exit(hello(url, undefined)), (exit) =>
        expect(Exit.isFailure(exit)).toBe(true),
      ),
    ));

  it('answers after a socket has come and gone', () =>
    run((url) =>
      Effect.gen(function* () {
        yield* hello(url, KEY);
        expect(yield* hello(url, KEY)).toBe('Hello, Ada');
      }),
    ));
});

const PIECE = 1024 * 1024;
const Bytes = RpcGroup.make(
  Rpc.make('Turn', {
    payload: { at: Schema.Finite, data: Schema.Uint8Array },
    success: Schema.Struct({ at: Schema.Finite, data: Schema.Uint8Array }),
    error: Schema.String,
  }),
);
const turning = Bytes.toLayer({
  Turn: ({ at, data }) =>
    data.length === 0
      ? Effect.fail('There is nothing to turn')
      : Effect.succeed({ at, data: data.toReversed() }),
});

const bytesOver = (binary: boolean, sent: Array<unknown> = []) =>
  Effect.gen(function* () {
    const url = yield* listeningTo(
      server(Bytes, turning, { path: '/rpc', key: KEY, binary }),
    );
    const protocol = yield* Layer.build(
      client(Bytes, {
        url,
        key: KEY,
        binary,
        retryTransientErrors: false,
        dial: (at, protocols) => {
          const socket = recording(at, protocols);
          const send = socket.send.bind(socket);
          socket.send = (data: string | Uint8Array<ArrayBuffer>) => {
            sent.push(data);
            send(data);
          };
          return socket;
        },
      }),
    );
    return yield* RpcClient.make(Bytes).pipe(Effect.provideContext(protocol));
  });

describe('long-running server that speaks binary', () => {
  const using = <A, E>(work: Effect.Effect<A, E, Scope.Scope>) =>
    Effect.runPromise(Effect.scoped(work).pipe(Effect.timeout('5 seconds')));

  it('carries many large pieces at once, each as its own bytes', () =>
    using(
      Effect.gen(function* () {
        const sent: Array<unknown> = [];
        const bytes = yield* bytesOver(true, sent);
        const pieces = [1, 2, 3, 4, 5, 6].map((at) => {
          const data = new Uint8Array(PIECE).fill(at);
          data[0] = 100 + at;
          return { at, data };
        });
        const turned = yield* Effect.forEach(
          pieces,
          (piece) => bytes.Turn(piece),
          { concurrency: 'unbounded' },
        );
        for (const [index, { at, data }] of turned.entries()) {
          expect(at).toBe(index + 1);
          expect(data.length).toBe(PIECE);
          expect([data[0], data.at(-1)]).toEqual([at, 100 + at]);
        }
        const size = sent.reduce<number>(
          (sum, one) => sum + (one as Uint8Array).byteLength,
          0,
        );
        expect(size).toBeLessThan(pieces.length * PIECE * 1.01);
      }),
    ));

  it('tells why a call failed', () =>
    using(
      Effect.gen(function* () {
        const bytes = yield* bytesOver(true);
        expect(
          yield* Effect.flip(bytes.Turn({ at: 0, data: new Uint8Array() })),
        ).toBe('There is nothing to turn');
      }),
    ));

  it('speaks JSON unless told', () =>
    using(
      Effect.gen(function* () {
        const sent: Array<unknown> = [];
        const bytes = yield* bytesOver(false, sent);
        const { data } = yield* bytes.Turn({
          at: 1,
          data: new Uint8Array([1, 2]),
        });
        expect([...data]).toEqual([2, 1]);
        expect(sent.every((one) => typeof one === 'string')).toBe(true);
      }),
    ));
});

const Visitor = Context.Reference<string>('test/Visitor', {
  defaultValue: () => 'nobody',
});
const Visits = RpcGroup.make(
  Rpc.make('Who', { success: Schema.String }),
  Rpc.make('News', { success: Schema.String, stream: true }),
);

const visits = Effect.gen(function* () {
  const news = yield* Queue.unbounded<string>();
  const gone = new Set<string>();
  let stopped = 0;
  const url = yield* listeningTo(
    server(
      Visits,
      Visits.toLayer({
        Who: () => Visitor,
        News: () =>
          Stream.fromQueue(news).pipe(
            Stream.ensuring(Effect.sync(() => void stopped++)),
          ),
      }),
      {
        path: '/rpc',
        connection: {
          tag: Visitor,
          initial: ({ url }) => {
            const name = new URL(url, 'http://test').searchParams.get('name');
            return name === null
              ? Effect.fail(HttpServerResponse.empty({ status: 403 }))
              : Effect.succeed(name);
          },
          keep: (name) =>
            Effect.succeed(
              gone.has(name) ? { code: 4001, reason: 'gone' } : null,
            ),
        },
      },
    ),
  );
  const visitor = (name?: string) =>
    Effect.gen(function* () {
      const context = yield* Layer.build(
        client(Visits, {
          url: name === undefined ? url : `${url}?name=${name}`,
          dial: recording,
          retryTransientErrors: false,
        }),
      );
      return yield* RpcClient.make(Visits).pipe(Effect.provideContext(context));
    });
  return { news, gone, visitor, stopped: () => stopped };
});

const closing = (socket: WebSocket) =>
  new Promise<CloseEvent>((resolve) =>
    socket.addEventListener('close', resolve, { once: true }),
  );

describe('long-running server with a connection', () => {
  const visiting = <A, E>(
    test: (
      world: Effect.Success<typeof visits>,
    ) => Effect.Effect<A, E, Scope.Scope>,
  ) =>
    Effect.runPromise(
      Effect.scoped(Effect.flatMap(visits, test)).pipe(
        Effect.timeout('5 seconds'),
      ),
    );

  it('gives each socket its own value', () =>
    visiting(({ visitor }) =>
      Effect.gen(function* () {
        const ada = yield* visitor('ada');
        const bob = yield* visitor('bob');
        expect(yield* ada.Who()).toBe('ada');
        expect(yield* bob.Who()).toBe('bob');
        expect(yield* ada.Who()).toBe('ada');
      }),
    ));

  it('refuses a socket whose value fails', () =>
    visiting(({ visitor }) =>
      Effect.gen(function* () {
        const nobody = yield* visitor();
        expect(Exit.isFailure(yield* Effect.exit(nobody.Who()))).toBe(true);
      }),
    ));

  it('ends a socket that may not go on, before its stream sends more', () =>
    visiting(({ visitor, news, gone, stopped }) =>
      Effect.gen(function* () {
        const ada = yield* visitor('ada');
        const heard = yield* Queue.unbounded<string>();
        const listening = yield* ada.News().pipe(
          Stream.runForEach((text) => Queue.offer(heard, text)),
          Effect.exit,
          Effect.forkScoped,
        );
        yield* Queue.offer(news, 'one');
        expect(yield* Queue.take(heard)).toBe('one');

        const closed = closing(opened.at(-1)!);
        gone.add('ada');
        yield* Queue.offer(news, 'two');
        const { code, reason } = yield* Effect.promise(() => closed);
        expect({ code, reason }).toEqual({ code: 4001, reason: 'gone' });
        yield* Fiber.await(listening);
        expect(yield* Queue.size(heard)).toBe(0);
        yield* Effect.promise(() =>
          vi.waitFor(() => expect(stopped()).toBe(1)),
        );
      }),
    ));

  it('answers a call, then ends a socket that may not go on', () =>
    visiting(({ visitor, gone }) =>
      Effect.gen(function* () {
        const ada = yield* visitor('ada');
        yield* ada.Who();
        const closed = closing(opened.at(-1)!);
        gone.add('ada');
        expect(yield* ada.Who()).toBe('ada');
        expect((yield* Effect.promise(() => closed)).code).toBe(4001);
      }),
    ));
});
