import { createServer } from 'node:http';
import { NodeHttpServer } from '@effect/platform-node';
import {
  Context,
  Effect,
  Exit,
  Fiber,
  Layer,
  Option,
  Schema,
  Stream,
} from 'effect';
import type { Scope } from 'effect';
import { HttpEffect, HttpRouter, HttpServer } from 'effect/http';
import { Rpc, RpcClient, RpcGroup } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { client as httpClient, server } from '../../transport/http/index.ts';
import { client as socketClient } from '../../transport/websocket/index.ts';
import { server as webSocketServer } from '../../transport/websocket/server/long-running/index.ts';
import type { Net } from '../index.ts';
import { net, netHttpServerLayer, netServices } from '../index.ts';

const Hello = Rpc.make('Hello', {
  payload: { name: Schema.String },
  success: Schema.String,
});
const Greetings = RpcGroup.make(Hello);
const handlers = Greetings.toLayer({
  Hello: ({ name }) => Effect.succeed(`Hello, ${name}`),
});

const KEY = 'the-right-key';

const app = Layer.mergeAll(
  webSocketServer(Greetings, handlers, { path: '/socket', key: KEY }),
  HttpRouter.add(
    'POST',
    '/http',
    HttpEffect.fromWebHandler(server(Greetings, handlers)),
  ),
);

const listening = <E, R>(
  serverLayer: Layer.Layer<HttpServer.HttpServer, E, R>,
) =>
  Effect.map(
    Layer.build(
      HttpRouter.serve(app, {
        disableLogger: true,
        disableListenLog: true,
      }).pipe(Layer.provideMerge(serverLayer)),
    ),
    (built) =>
      HttpServer.formatAddress(
        Context.get(built, HttpServer.HttpServer).address,
      ),
  );

const overHttp = (url: string) =>
  Effect.flatMap(RpcClient.make(Greetings), (greetings) =>
    greetings.Hello({ name: 'Ada' }),
  ).pipe(Effect.provide(httpClient(Greetings, { url: `${url}/http` })));

const overSocket = (url: string, key: string) =>
  Effect.flatMap(RpcClient.make(Greetings), (greetings) =>
    greetings.Hello({ name: 'Ada' }),
  ).pipe(
    Effect.provide(
      socketClient(Greetings, {
        url: `${url}/socket`,
        key,
        retryTransientErrors: false,
      }),
    ),
  );

interface Subject {
  readonly run: <A, E>(
    test: (url: string) => Effect.Effect<A, E, Scope.Scope>,
  ) => Promise<A>;
  readonly nobody: string;
}

const keepsTheContract = ({ run, nobody }: Subject) => {
  it('answers a call over HTTP', () =>
    run((url) =>
      Effect.map(overHttp(url), (answer) => expect(answer).toBe('Hello, Ada')),
    ));

  it('answers a call over a socket that offers the key', () =>
    run((url) =>
      Effect.map(overSocket(url, KEY), (answer) =>
        expect(answer).toBe('Hello, Ada'),
      ),
    ));

  it('refuses a socket that offers another key', () =>
    run((url) =>
      Effect.map(Effect.exit(overSocket(url, 'a-wrong-key')), (exit) =>
        expect(Exit.isFailure(exit)).toBe(true),
      ),
    ));

  it('fails a call to an address nobody serves', () =>
    run(() =>
      Effect.map(
        Effect.all([
          Effect.exit(overHttp(nobody)),
          Effect.exit(overSocket(nobody, KEY)),
        ]),
        (exits) => expect(exits.every(Exit.isFailure)).toBe(true),
      ),
    ));
};

const within = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(
    Effect.scoped(effect).pipe(Effect.timeout('5 seconds')),
  ) as Promise<A>;

describe('real', () => {
  keepsTheContract({
    run: (test) =>
      within(
        Effect.flatMap(
          listening(
            NodeHttpServer.layer(createServer, { host: '127.0.0.1', port: 0 }),
          ),
          test,
        ),
      ),
    nobody: 'http://127.0.0.1:9',
  });
});

describe('fake', () => {
  const world = FakeWorld.make([net]);
  const control = (name: string, payload: object = {}) =>
    world.control('net', name, payload);
  const Waiting = Schema.Struct({ waiting: Schema.Array(Schema.String) });
  const waiting = Effect.map(
    Stream.runHead(world.fakes),
    (fakes) =>
      Schema.decodeUnknownSync(Waiting)(Option.getOrThrow(fakes)[0]?.value)
        .waiting,
  );
  const run = <A, E>(test: (url: string) => Effect.Effect<A, E, Scope.Scope>) =>
    within(
      Effect.flatMap(listening(netHttpServerLayer('10.0.0.9')), test).pipe(
        Effect.provide(world.layer),
      ),
    );

  keepsTheContract({ run, nobody: 'http://10.0.0.1' });

  it('fails every call to a host whose line is cut, until it is restored', () =>
    run((url) =>
      Effect.gen(function* () {
        yield* control('Cut', { host: '10.0.0.9' });
        expect(Exit.isFailure(yield* Effect.exit(overHttp(url)))).toBe(true);
        expect(Exit.isFailure(yield* Effect.exit(overSocket(url, KEY)))).toBe(
          true,
        );
        yield* control('Restore', { host: '10.0.0.9' });
        expect(yield* overHttp(url)).toBe('Hello, Ada');
        expect(yield* overSocket(url, KEY)).toBe('Hello, Ada');
      }),
    ));

  it('holds every call back until it lets them go', () =>
    run((url) =>
      Effect.gen(function* () {
        yield* control('HoldAnswers', { host: '10.0.0.9' });
        const held = yield* Effect.forkChild(overHttp(url));
        expect(
          yield* Effect.timeoutOption(Fiber.join(held), '50 millis'),
        ).toEqual(Option.none());
        expect(yield* waiting).toEqual(['10.0.0.9']);
        yield* control('LetAnswersGo', { host: '10.0.0.9' });
        expect(yield* Fiber.join(held)).toBe('Hello, Ada');
        expect(yield* waiting).toEqual([]);
      }),
    ));

  it('waits no more for a call, over HTTP or a socket, that was given up', () =>
    run((url) =>
      Effect.gen(function* () {
        yield* control('HoldAnswers', { host: '10.0.0.9' });
        for (const call of [overHttp(url), overSocket(url, KEY)]) {
          const held = yield* Effect.forkChild(call);
          while ((yield* waiting).length === 0) yield* Effect.sleep('1 millis');
          yield* Fiber.interrupt(held);
          while ((yield* waiting).length > 0) yield* Effect.sleep('1 millis');
        }
        yield* control('LetAnswersGo', { host: '10.0.0.9' });
      }),
    ));

  it('serves one host on many ports, each its own, and a cut host on none', () =>
    within(
      Effect.gen(function* () {
        const plain = yield* listening(netHttpServerLayer('10.0.0.9'));
        const other = yield* listening(netHttpServerLayer('10.0.0.9', 41000));
        expect(other).toBe('http://10.0.0.9:41000');
        expect(yield* overHttp(plain)).toBe('Hello, Ada');
        expect(yield* overSocket(other, KEY)).toBe('Hello, Ada');
        expect(
          Exit.isFailure(yield* Effect.exit(overHttp('http://10.0.0.9:41001'))),
        ).toBe(true);
        yield* control('Cut', { host: '10.0.0.9' });
        expect(Exit.isFailure(yield* Effect.exit(overHttp(other)))).toBe(true);
        yield* control('Restore', { host: '10.0.0.9' });
      }).pipe(Effect.provide(world.layer)),
    ));

  it('serves and calls with only its network services', () =>
    within(
      Effect.gen(function* () {
        const url = yield* listening(netHttpServerLayer('10.0.0.9'));
        const alone = Context.pick(...netServices)(
          yield* Effect.context<Net>(),
        );
        const answers = yield* Effect.provideContext(
          Effect.scoped(
            Effect.flatMap(
              listening(netHttpServerLayer('10.0.0.8')),
              (served) => Effect.all([overHttp(url), overSocket(served, KEY)]),
            ),
          ),
          alone,
        );
        expect(answers).toEqual(['Hello, Ada', 'Hello, Ada']);
      }).pipe(Effect.provide(world.layer)),
    ));
});
