import { Cause, Effect, Exit, Fiber, Queue, Ref, Stream } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { server } from '@kestack/rpc-toolkit/rpc/websocket/long-running';
import { Memory } from '@kestack/std-toolkit/memory';
import { ConnectServerForAppServer, SETUP_PATH } from '../../connect/index.ts';
import type { Setup } from '../../connect/index.ts';
import {
  disk,
  freePort,
  greet,
  greetHandlers,
  greetOnceUp,
  Greetings,
  listenOn,
  notesTable,
  serving,
} from '../../tests/fixture.ts';
import { defineAppServer, runAppServer } from '../index.ts';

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
    server(
      ConnectServerForAppServer,
      ConnectServerForAppServer.toLayer({
        About: () =>
          Effect.succeed({
            name: 'Connect',
            description: 'test',
            revision: 1,
            minRevision: 1,
          }),
        'Setup.Watch': ({ pass }) =>
          pass === PASS
            ? Stream.fromQueue(setups)
            : Stream.die('a pass that is not the apps'),
        'Crash.Report': ({ why }) =>
          Ref.update(reports, (all) => [...all, why]),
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
      disk,
      bindTable: (table) => ({
        layer: Memory.layer(table),
        setup: Effect.void,
      }),
    }),
  );
  const at = `http://127.0.0.1:${port}`;
  return { setups, reports, running, at, port, connectUrl: url };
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

  it('tells Connect why it stopped, when it cannot listen', () =>
    run(
      Effect.gen(function* () {
        const { setups, reports, running, connectUrl } = yield* started;
        yield* Queue.offer(setups, {
          port: Number(new URL(connectUrl).port),
          key: 'first',
          dataFolder: '/data',
        });
        const exit = yield* Fiber.await(running);
        expect(Exit.isFailure(exit)).toBe(true);
        const [why] = yield* Ref.get(reports);
        expect(why).toBeDefined();
      }),
    ));

  it('stops, and tells Connect why, when Setup fails before it gives a port', () =>
    run(
      Effect.gen(function* () {
        const { setups, reports, running } = yield* started;
        yield* Queue.failCause(setups, Cause.die('no data folder'));
        const exit = yield* Fiber.await(running);
        expect(Exit.isFailure(exit)).toBe(true);
        expect(yield* Ref.get(reports)).toHaveLength(1);
      }),
    ));
});
