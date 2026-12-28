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
