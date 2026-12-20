import { Effect, Exit, Fiber, Queue, Ref, Stream } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { route } from '@kestack/rpc-toolkit/rpc/websocket';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { ConnectServerForAppServer, SETUP_PATH } from '../../connect/index.ts';
import type { Setup } from '../../connect/index.ts';
import {
  freePort,
  greet,
  greetHandlers,
  greetOnceUp,
  Greetings,
  notesTable,
  serving,
} from '../../tests/fixture.ts';
import { defineAppServer, runAppServer } from '../index.ts';
import { listenOn } from '../../tests/fixture.ts';

const PASS = 'the-apps-pass';

const app = defineAppServer({
  contract: Greetings,
  table: notesTable,
  handlers: greetHandlers,
});

const connect = Effect.gen(function* () {
  const setups = yield* Queue.unbounded<Setup>();
  const reports = yield* Ref.make<ReadonlyArray<string>>([]);
  const url = yield* serving(
    route(
      ConnectServerForAppServer,
      ConnectServerForAppServer.toLayer({
        About: () =>
          Effect.succeed({
            name: 'Connect',
            description: 'test',
            version: '1.0',
          }),
        Setup: ({ pass }) =>
          pass === PASS
            ? Stream.fromQueue(setups)
            : Stream.die('a pass that is not the apps'),
        Report: ({ why }) => Ref.update(reports, (all) => [...all, why]),
      }),
      { path: SETUP_PATH },
    ),
  );
  return { url, setups, reports };
});

const started = Effect.gen(function* () {
  const { url, setups, reports } = yield* connect;
  const port = yield* freePort;
  const running = yield* Effect.forkScoped(
    runAppServer(app, {
      connect: { url, pass: PASS },
      listen: listenOn,
      bindTable: (table) => Memory.bind(table),
    }),
  );
  const at = `http://127.0.0.1:${port}`;
  return { setups, reports, running, at, port };
});

const run = <A, E>(test: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(test).pipe(Effect.timeout('10 seconds')));

describe('runAppServer', () => {
  it('listens where Setup says, and answers a client with the key', () =>
    run(
      Effect.gen(function* () {
        const { setups, at, port } = yield* started;
        yield* Queue.offer(setups, {
          port,
          key: 'first',
          dataFolder: '/data/greetings',
        });
        expect(yield* greetOnceUp(at, 'first')).toBe(
          'Hello from /data/greetings',
        );
      }),
    ));

  it('refuses a client with another key', () =>
    run(
      Effect.gen(function* () {
        const { setups, at, port } = yield* started;
        yield* Queue.offer(setups, { port, key: 'first', dataFolder: '/data' });
        yield* greetOnceUp(at, 'first');
        expect(Exit.isFailure(yield* Effect.exit(greet(at, 'wrong')))).toBe(
          true,
        );
      }),
    ));

  it('takes a new key without starting again', () =>
    run(
      Effect.gen(function* () {
        const { setups, at, port, running } = yield* started;
        yield* Queue.offer(setups, { port, key: 'first', dataFolder: '/data' });
        yield* greetOnceUp(at, 'first');
        yield* Queue.offer(setups, {
          port,
          key: 'second',
          dataFolder: '/data',
        });
        yield* greetOnceUp(at, 'second');
        expect(Exit.isFailure(yield* Effect.exit(greet(at, 'first')))).toBe(
          true,
        );
        expect(running.pollUnsafe()).toBeUndefined();
      }),
    ));

  it('tells Connect why it stopped, when Connect moves it', () =>
    run(
      Effect.gen(function* () {
        const { setups, reports, at, port, running } = yield* started;
        yield* Queue.offer(setups, { port, key: 'first', dataFolder: '/data' });
        yield* greetOnceUp(at, 'first');
        yield* Queue.offer(setups, {
          port: port + 1,
          key: 'first',
          dataFolder: '/data',
        });
        const exit = yield* Fiber.await(running);
        expect(Exit.isFailure(exit)).toBe(true);
        const [why] = yield* Ref.get(reports);
        expect(why).toContain('must be started again');
      }),
    ));
});
