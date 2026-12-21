import { Effect, Exit } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { Socket } from 'effect/socket';
import { describe, expect, it } from 'vitest';
import { connectOnFakeNet, wanted } from './connect.ts';
import type { Started } from './connect.ts';

const ask = (path: string, init?: RequestInit) =>
  Effect.gen(function* () {
    const fetch = yield* FetchHttpClient.Fetch;
    const answer = yield* Effect.promise(() =>
      fetch(`http://10.0.0.3${path}`, init),
    );
    return {
      status: answer.status,
      text: yield* Effect.promise(() => answer.text()),
    };
  });

const listening: Effect.Effect<void> = Effect.flatMap(
  ask('/apps/echo/hello'),
  ({ status }) =>
    status === 502
      ? Effect.andThen(Effect.sleep('10 millis'), listening)
      : Effect.void,
);

const runningAndListening = (seen: Started['appsSeen']) =>
  Effect.andThen(
    seen(({ apps }) => apps[0]?.status._tag === 'Running'),
    listening.pipe(Effect.timeout('2 seconds'), Effect.orDie),
  );

describe('HTTP', () => {
  it('forwards a request to the App, its prefix taken off, once it listens', () =>
    Effect.runPromise(
      connectOnFakeNet({ apps: [wanted('echo')] }, ({ appsSeen }) =>
        Effect.gen(function* () {
          yield* runningAndListening(appsSeen);
          const hello = yield* ask('/apps/echo/hello?x=1');
          expect(hello.status).toBe(200);
          expect(JSON.parse(hello.text)).toEqual({
            url: '/hello?x=1',
            prefix: '/apps/echo',
            port: 41000,
          });
          const echoed = yield* ask('/apps/echo/echo', {
            method: 'POST',
            body: 'ping',
          });
          expect(echoed).toEqual({ status: 200, text: 'ping' });
        }),
      ),
    ));

  it('answers 404 for an App not here', () =>
    Effect.runPromise(
      connectOnFakeNet({ apps: [wanted('echo')] }, () =>
        Effect.gen(function* () {
          expect((yield* ask('/apps/notes/hello')).status).toBe(404);
        }),
      ),
    ));

  it('answers 502 while the App is not running', () =>
    Effect.runPromise(
      connectOnFakeNet(
        { apps: [wanted('echo')], programs: { echo: () => Effect.never } },
        ({ appsSeen }) =>
          Effect.gen(function* () {
            yield* appsSeen(({ apps }) => apps[0]?.status._tag === 'Starting');
            expect((yield* ask('/apps/echo/hello')).status).toBe(502);
          }),
      ),
    ));
});

describe('WebSocket', () => {
  it('relays messages both ways, and how the App closed it', () =>
    Effect.runPromise(
      connectOnFakeNet({ apps: [wanted('echo')] }, ({ appsSeen }) =>
        Effect.gen(function* () {
          yield* runningAndListening(appsSeen);
          const socket = yield* Socket.makeWebSocket(
            'ws://10.0.0.3/apps/echo/ws',
          );
          const reader = yield* socket.reader;
          const writer = yield* socket.writer;
          yield* writer.write('hello');
          expect(yield* reader.pull).toEqual(['hello']);
          yield* writer.write('bye');
          const closed = yield* Effect.exit(reader.pull);
          expect(closed).toMatchObject(
            Exit.fail({ reason: { _tag: 'SocketCloseError', code: 4000 } }),
          );
        }),
      ),
    ));

  it('refuses the socket with 502 while the App is not running', () =>
    Effect.runPromise(
      connectOnFakeNet(
        { apps: [wanted('echo')], programs: { echo: () => Effect.never } },
        ({ appsSeen }) =>
          Effect.gen(function* () {
            yield* appsSeen(({ apps }) => apps[0]?.status._tag === 'Starting');
            const socket = yield* Socket.makeWebSocket(
              'ws://10.0.0.3/apps/echo/ws',
            );
            expect((yield* Effect.exit(socket.reader))._tag).toBe('Failure');
          }),
      ),
    ));
});
