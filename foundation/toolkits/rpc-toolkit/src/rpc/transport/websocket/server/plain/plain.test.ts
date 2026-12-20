import { createServer } from 'node:http';
import { NodeHttpServer } from '@effect/platform-node';
import { Context, Effect, Exit, Layer, Ref, Schema } from 'effect';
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

const listening = listeningWith(KEY);

function listeningWith(key: string | Effect.Effect<string>) {
  return Effect.gen(function* () {
    const served = yield* Layer.build(
      HttpRouter.serve(route(Greetings, handlers, { path: '/rpc', key }), {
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
}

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

describe('route with a key that changes', () => {
  it('opens a socket for the key it holds now, and refuses the one before', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const key = yield* Ref.make('first-key');
          const url = yield* listeningWith(Ref.get(key));
          expect(yield* hello(url, 'first-key')).toBe('Hello, Ada');
          yield* Ref.set(key, 'second-key');
          const refused = yield* Effect.exit(hello(url, 'first-key'));
          expect(Exit.isFailure(refused)).toBe(true);
          expect(yield* hello(url, 'second-key')).toBe('Hello, Ada');
        }),
      ).pipe(Effect.timeout('5 seconds')),
    ));
});
