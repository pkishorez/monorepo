import { createServer } from 'node:http';
import { NodeHttpServer } from '@effect/platform-node';
import { Context, Effect, Layer, Schema, Stream } from 'effect';
import { HttpEffect, HttpRouter, HttpServer } from 'effect/http';
import { Rpc, RpcClient, RpcGroup } from 'effect/rpc';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  client as httpClient,
  server as httpServer,
} from '../rpc/transport/http/index.ts';
import { client as inProcessClient } from '../rpc/transport/in-process/index.ts';
import {
  client as messagePortClient,
  server as messagePortServer,
} from '../rpc/transport/message-port/index.ts';
import { server as durableObjectServer } from '../rpc/transport/websocket/server/durable-object/index.ts';
import {
  fakeDurableObject,
  workerdGlobals,
} from '../rpc/transport/websocket/server/durable-object/fake/index.ts';
import { server as longRunningServer } from '../rpc/transport/websocket/server/long-running/index.ts';
import { client as websocketClient } from '../rpc/transport/websocket/index.ts';
import { inside, open, send } from './harness.ts';

const Greetings = RpcGroup.make(
  Rpc.make('Hello', {
    payload: { name: Schema.String },
    success: Schema.String,
  }),
  Rpc.make('Count', { success: Schema.Number, stream: true }),
);

const Handlers = Greetings.toLayer({
  Hello: ({ name }) => Effect.succeed(`Hello, ${name}`),
  Count: () => Stream.make(1, 2, 3),
});

const program = Effect.gen(function* () {
  const api = yield* RpcClient.make(Greetings);
  const hello = yield* api.Hello({ name: 'Ada' });
  const counted = yield* Stream.runCollect(api.Count());
  return { hello, counted };
}).pipe(Effect.scoped);

const node = NodeHttpServer.layer(createServer, {
  host: '127.0.0.1',
  port: 0,
  gracefulShutdownTimeout: 100,
});

const addressOf = (built: Context.Context<HttpServer.HttpServer>) =>
  HttpServer.formatAddress(Context.get(built, HttpServer.HttpServer).address);

const ANSWER = { hello: 'Hello, Ada', counted: [1, 2, 3] };

describe('the examples in docs/examples.md', () => {
  it('HTTP', async () => {
    const fetch = httpServer(Greetings, Handlers);
    const answer = await Effect.runPromise(
      Effect.gen(function* () {
        const built = yield* Layer.build(
          HttpRouter.serve(
            HttpRouter.add('POST', '/rpc', HttpEffect.fromWebHandler(fetch)),
            { disableLogger: true, disableListenLog: true },
          ).pipe(Layer.provideMerge(node)),
        );
        return yield* program.pipe(
          Effect.provide(
            httpClient(Greetings, { url: `${addressOf(built)}/rpc` }),
          ),
        );
      }).pipe(Effect.scoped),
    );
    expect(answer).toEqual(ANSWER);
  });

  it('a WebSocket to a program that keeps running', async () => {
    const answer = await Effect.runPromise(
      Effect.gen(function* () {
        const built = yield* Layer.build(
          HttpRouter.serve(
            longRunningServer(Greetings, Handlers, { path: '/live' }),
            { disableLogger: true, disableListenLog: true },
          ).pipe(Layer.provideMerge(node)),
        );
        return yield* program.pipe(
          Effect.provide(
            websocketClient(Greetings, { url: `${addressOf(built)}/live` }),
          ),
        );
      }).pipe(Effect.scoped),
    );
    expect(answer).toEqual(ANSWER);
  });

  it('a message port', async () => {
    const { port1, port2 } = new MessageChannel();
    const answer = await Effect.runPromise(
      Effect.gen(function* () {
        yield* Layer.build(messagePortServer(Greetings, Handlers, port1));
        return yield* program.pipe(
          Effect.provide(messagePortClient(Greetings, port2)),
        );
      }).pipe(Effect.scoped),
    );
    port1.close();
    expect(answer).toEqual(ANSWER);
  });

  it('in process', async () => {
    const answer = await Effect.runPromise(
      program.pipe(Effect.provide(inProcessClient(Greetings, Handlers))),
    );
    expect(answer).toEqual(ANSWER);
  });

  describe('a WebSocket to a Durable Object', () => {
    beforeEach(() => {
      for (const [name, value] of Object.entries(workerdGlobals))
        vi.stubGlobal(name, value);
    });
    afterEach(() => vi.unstubAllGlobals());

    it('answers', async () => {
      const object = fakeDurableObject();
      const served = await inside(
        object,
        durableObjectServer(Greetings, Handlers),
      );
      const socket = await open(object, served);
      await send(
        served,
        socket,
        JSON.stringify({
          _tag: 'Request',
          id: '1',
          tag: 'Hello',
          payload: { name: 'Ada' },
          headers: [],
        }),
      );
      await vi.waitFor(() =>
        expect(socket.sent.join()).toContain(ANSWER.hello),
      );
    });
  });
});
