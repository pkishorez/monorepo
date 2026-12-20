import { Effect, Exit, Fiber, Layer, Queue, Schedule, Stream } from 'effect';
import type { Scope } from 'effect';
import { RpcClient } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import { server as portServer } from '@kestack/rpc-toolkit/rpc/message-port';
import { route } from '@kestack/rpc-toolkit/rpc/websocket';
import { ConnectUiForAppUi } from '../../connect/index.ts';
import type { AppServer } from '../../connect/index.ts';
import { APP_PATH, Refused } from '../../app-contract/index.ts';
import { Greetings, freePort, serving } from '../../tests/fixture.ts';
import { appUiLayer } from '../connection.ts';
import { Haptics } from '../define.ts';

const greetingServer = (port: number, key: string, said: string) =>
  serving(
    route(Greetings, Greetings.toLayer({ Greet: () => Effect.succeed(said) }), {
      path: APP_PATH,
      key,
    }),
    port,
  );

const connectUi = Effect.gen(function* () {
  const servers = yield* Queue.unbounded<AppServer>();
  const channel = yield* Effect.acquireRelease(
    Effect.sync(() => new MessageChannel()),
    ({ port1, port2 }) =>
      Effect.sync(() => {
        port1.close();
        port2.close();
      }),
  );
  yield* Layer.build(
    portServer(ConnectUiForAppUi, channel.port2).pipe(
      Layer.provide(
        ConnectUiForAppUi.toLayer({
          About: () =>
            Effect.succeed({
              name: 'Connect UI',
              description: 'test',
              version: '1.0',
            }),
          AppServer: () => Stream.fromQueue(servers),
          PlayHaptic: () =>
            Effect.fail(new Refused({ why: 'This browser cannot vibrate' })),
        }),
      ),
    ),
  );
  return { servers, port: channel.port1 };
});

const run = <A, E>(test: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(test).pipe(Effect.timeout('10 seconds')));

describe('appUiLayer', () => {
  it('waits for its server, then reaches it with the key Connect gave', () =>
    run(
      Effect.gen(function* () {
        const { servers, port } = yield* connectUi;
        const at = yield* freePort;
        yield* greetingServer(at, 'first', 'Hello');
        const layer = yield* Layer.build(appUiLayer(Greetings, port));
        const greetings = yield* RpcClient.make(Greetings).pipe(
          Effect.provide(Layer.succeedContext(layer)),
        );
        const asked = yield* Effect.forkChild(greetings.Greet(), {
          startImmediately: true,
        });
        yield* Queue.offer(servers, {
          url: `http://127.0.0.1:${at}`,
          key: 'first',
        });
        expect(yield* Fiber.join(asked)).toBe('Hello');
      }),
    ));

  it('reaches its server again at the new address and key after it moves', () =>
    run(
      Effect.gen(function* () {
        const { servers, port } = yield* connectUi;
        const firstPort = yield* freePort;
        const firstServer = yield* Effect.forkScoped(
          Effect.scoped(
            Effect.andThen(
              greetingServer(firstPort, 'first', 'Before'),
              Effect.never,
            ),
          ),
        );
        yield* Queue.offer(servers, {
          url: `http://127.0.0.1:${firstPort}`,
          key: 'first',
        });
        const layer = yield* Layer.build(appUiLayer(Greetings, port));
        const greetings = yield* RpcClient.make(Greetings).pipe(
          Effect.provide(Layer.succeedContext(layer)),
        );
        expect(yield* greetings.Greet()).toBe('Before');
        const secondPort = yield* freePort;
        yield* greetingServer(secondPort, 'second', 'After');
        yield* Queue.offer(servers, {
          url: `http://127.0.0.1:${secondPort}`,
          key: 'second',
        });
        yield* Fiber.interrupt(firstServer);
        expect(
          yield* greetings.Greet().pipe(
            Effect.retry({
              schedule: Schedule.spaced('20 millis'),
              times: 100,
            }),
          ),
        ).toBe('After');
      }),
    ));

  it('plays a haptic through Connect, and says why when it cannot', () =>
    run(
      Effect.gen(function* () {
        const { port } = yield* connectUi;
        const exit = yield* Effect.exit(
          Effect.flatMap(Haptics, ({ play }) => play('light')).pipe(
            Effect.provide(appUiLayer(Greetings, port)),
          ),
        );
        expect(exit).toEqual(
          Exit.fail(new Refused({ why: 'This browser cannot vibrate' })),
        );
      }),
    ));
});
