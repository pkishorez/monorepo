import { createServer } from 'node:http';
import { NodeHttpServer } from '@effect/platform-node';
import { Context, Effect, Exit, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import { Rpc, RpcClient, RpcGroup } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import { client } from '../../client/index.ts';
import type { Dial } from '../../client/index.ts';
import { route } from './plain.ts';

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

const listening = Effect.gen(function* () {
  const served = yield* Layer.build(
    HttpRouter.serve(route(Greetings, handlers, { path: '/rpc', key: KEY }), {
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

describe('route', () => {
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
});
