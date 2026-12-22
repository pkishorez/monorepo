import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { Effect, Exit, Layer, Option, Queue, Scope, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { Socket } from 'effect/socket';
import { NodeSocketServer } from '@effect/platform-node';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { linkCalls } from '../actor-tab/index.ts';
import { connect, makeLink } from '../app.tsx';
import {
  CONNECT_PATH,
  PROTOCOL,
  ServedRpcs,
  serialization,
} from '../server/rpc/contract/index.ts';
import type { TabClient } from '../server/rpc/contract/index.ts';
import { linkedAs } from '../server/tests/serve.ts';
import { started } from '../services/kabuki-session/tests/diary.ts';

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const freePort = () =>
  new Promise<number>((resolve) => {
    const server = createServer();
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => resolve(port));
    });
  });

interface Accepted {
  readonly query: URLSearchParams;
  readonly client: TabClient;
}

const devtools = (port: number, accepted: Queue.Queue<Accepted>) =>
  Effect.gen(function* () {
    const server = yield* NodeSocketServer.makeWebSocket({
      host: '127.0.0.1',
      port,
      path: CONNECT_PATH,
    });
    yield* server
      .run((socket) =>
        Effect.gen(function* () {
          const request = yield* Effect.serviceOption(
            NodeSocketServer.IncomingMessage,
          );
          const query = new URL(
            Option.match(request, {
              onNone: () => '',
              onSome: ({ url }) => url ?? '',
            }),
            'http://devtools',
          ).searchParams;
          const protocol = yield* Layer.build(
            RpcClient.layerProtocolSocket({ retryTransientErrors: false }).pipe(
              Layer.provide(Layer.succeed(Socket.Socket)(socket)),
              Layer.provide(serialization),
            ),
          );
          const client = yield* RpcClient.make(ServedRpcs).pipe(
            Effect.provideContext(protocol),
          );
          yield* Queue.offer(accepted, { query, client });
          yield* Effect.never;
        }).pipe(Effect.scoped),
      )
      .pipe(Effect.forkScoped);
  });

describe('connect', () => {
  it(
    'dials DevTools under a name once it runs, answers its calls, and dials again under the same name when DevTools comes back',
    () =>
      run(
        Effect.gen(function* () {
          const port = yield* Effect.promise(freePort);
          const { app, write } = yield* started;
          write('first', 5);
          const link = makeLink();
          const stop = connect({
            url: `ws://127.0.0.1:${port}`,
            name: 'diary',
            environment: 'kishores-mbp',
            link,
          })(app);
          yield* Effect.addFinalizer(() => Effect.sync(stop));
          const accepted = yield* Queue.unbounded<Accepted>();

          yield* linkedAs(link, 'Unreachable');
          const first = yield* Scope.make();
          yield* devtools(port, accepted).pipe(Scope.provide(first));
          const one = yield* Queue.take(accepted);
          expect(one.query.get('name')).toBe('diary');
          expect(one.query.get('app')).toBe('Diary');
          expect(one.query.get('environment')).toBe('kishores-mbp');
          expect(one.query.get('protocol')).toBe(String(PROTOCOL));
          yield* one.client.held({ devtools: 'http://devtools/diary' });
          const connected = yield* linkedAs(link, 'Connected');
          expect(connected.devtools).toBe('http://devtools/diary');
          const told = yield* one.client.history({}).pipe(Stream.runHead);
          expect(Option.getOrThrow(told).entries).toHaveLength(1);

          yield* Scope.close(first, Exit.void);
          const second = yield* Scope.make();
          yield* devtools(port, accepted).pipe(Scope.provide(second));
          const two = yield* Queue.take(accepted);
          expect(two.query.get('name')).toBe('diary');
          const { model } = yield* two.client.look({ address: 'Diary' });
          expect(model).toEqual({
            notes: [{ at: new Date(5).toISOString(), text: 'first' }],
          });
          yield* Scope.close(second, Exit.void);
        }),
      ),
    20_000,
  );

  it("in a browser, dials with the page's host as its Environment, unless given one, and tells the page it is on", () =>
    run(
      Effect.gen(function* () {
        vi.stubGlobal('location', {
          href: 'https://app.trycloudflare.com/notes',
          host: 'app.trycloudflare.com',
        });
        const port = yield* Effect.promise(freePort);
        const accepted = yield* Queue.unbounded<Accepted>();
        yield* devtools(port, accepted);
        const { app } = yield* started;
        const page = connect({ url: `ws://127.0.0.1:${port}` })(app);
        yield* Effect.addFinalizer(() => Effect.sync(page));
        const one = yield* Queue.take(accepted);
        expect(one.query.get('environment')).toBe('app.trycloudflare.com');
        expect(
          Option.getOrThrow(yield* one.client.page().pipe(Stream.runHead)),
        ).toBe('https://app.trycloudflare.com/notes');
        const given = connect({
          url: `ws://127.0.0.1:${port}`,
          environment: 'staging',
        })(app);
        yield* Effect.addFinalizer(() => Effect.sync(given));
        expect((yield* Queue.take(accepted)).query.get('environment')).toBe(
          'staging',
        );
      }),
    ));

  it('answers without a FakeWorld when its loader fails, and says so once', () =>
    run(
      Effect.gen(function* () {
        const said = vi.spyOn(console, 'error').mockImplementation(() => {});
        yield* Effect.addFinalizer(() => Effect.sync(() => said.mockRestore()));
        const port = yield* Effect.promise(freePort);
        const accepted = yield* Queue.unbounded<Accepted>();
        yield* devtools(port, accepted);
        const { app } = yield* started;
        const stop = connect({
          url: `ws://127.0.0.1:${port}`,
          world: () => Promise.reject(new Error('no world here')),
        })(app);
        yield* Effect.addFinalizer(() => Effect.sync(stop));
        const one = yield* Queue.take(accepted);
        expect(
          Option.getOrThrow(yield* one.client.world().pipe(Stream.runHead)),
        ).toEqual([]);
        expect(said).toHaveBeenCalledTimes(1);
        expect(said.mock.calls[0]![1]).toMatchObject({
          message: 'no world here',
        });
      }),
    ));

  it('in a build, dials nowhere until the page is opened with the switch, then sends its token', () =>
    run(
      Effect.gen(function* () {
        vi.stubEnv('PROD', true);
        const kept = new Map<string, string>();
        vi.stubGlobal('sessionStorage', {
          getItem: (key: string) => kept.get(key) ?? null,
          setItem: (key: string, value: string) => void kept.set(key, value),
        });
        const shown: Array<string> = [];
        vi.stubGlobal('history', {
          state: null,
          replaceState: (_: unknown, __: string, page: string) =>
            void shown.push(page),
        });
        const port = yield* Effect.promise(freePort);
        const accepted = yield* Queue.unbounded<Accepted>();
        yield* devtools(port, accepted);
        const { app } = yield* started;
        const url = `ws://127.0.0.1:${port}`;

        vi.stubGlobal('location', {
          href: 'https://shop.example.com/',
          host: 'shop.example.com',
        });
        const off = makeLink();
        const quiet = connect({ url, token: 'baked-in', link: off })(app);
        yield* Effect.addFinalizer(() => Effect.sync(quiet));
        yield* linkedAs(off, 'SwitchedOff');
        expect(yield* Queue.size(accepted)).toBe(0);

        vi.stubGlobal('location', {
          href: 'https://shop.example.com/?devtools=secret',
          host: 'shop.example.com',
        });
        const switched = connect({ url })(app);
        yield* Effect.addFinalizer(() => Effect.sync(switched));
        expect((yield* Queue.take(accepted)).query.get('token')).toBe('secret');
        expect(shown).toEqual(['https://shop.example.com/']);
        expect([...kept.values()]).toContain('secret');
      }),
    ));

  it('dials a new address at once when asked, and again at once on Retry', () =>
    run(
      Effect.gen(function* () {
        const dead = yield* Effect.promise(freePort);
        const port = yield* Effect.promise(freePort);
        const accepted = yield* Queue.unbounded<Accepted>();
        const { app } = yield* started;
        const link = makeLink();
        const stop = connect({ url: `ws://127.0.0.1:${dead}`, link })(app);
        yield* Effect.addFinalizer(() => Effect.sync(stop));
        yield* linkedAs(link, 'Unreachable');
        yield* devtools(port, accepted);
        yield* linkCalls(link).dialAt({
          url: `ws://127.0.0.1:${port}`,
          token: 'new',
        });
        const one = yield* Queue.take(accepted).pipe(
          Effect.timeout('400 millis'),
        );
        expect(one.query.get('token')).toBe('new');
        stop();
        yield* linkedAs(link, 'Off');
        const again = connect({ url: `ws://127.0.0.1:${dead}`, link })(app);
        yield* Effect.addFinalizer(() => Effect.sync(again));
        yield* linkedAs(link, 'Unreachable');
        yield* linkCalls(link).retry();
        expect((yield* linkedAs(link, 'Looking')).url).toBe(
          `ws://127.0.0.1:${dead}`,
        );
      }),
    ));

  it('loads the FakeWorld and starts the Recorder only once it dials DevTools: a build that does not dial loads nothing', () =>
    run(
      Effect.gen(function* () {
        vi.stubEnv('PROD', true);
        const { app } = yield* started;
        let loaded = 0;
        const world = () => {
          loaded++;
          return Promise.reject(new Error('not wanted'));
        };
        const said = vi.spyOn(console, 'error').mockImplementation(() => {});
        yield* Effect.addFinalizer(() => Effect.sync(() => said.mockRestore()));
        const off = makeLink();
        const quiet = connect({ link: off, world })(app);
        yield* Effect.addFinalizer(() => Effect.sync(quiet));
        yield* linkedAs(off, 'SwitchedOff');
        expect(loaded).toBe(0);

        vi.unstubAllEnvs();
        const port = yield* Effect.promise(freePort);
        const link = makeLink();
        const dialed = connect({ url: `ws://127.0.0.1:${port}`, link, world })(
          app,
        );
        yield* Effect.addFinalizer(() => Effect.sync(dialed));
        yield* linkedAs(link, 'Unreachable');
        expect(loaded).toBe(1);
      }),
    ));

  it('never throws into the app where there are no sockets', () => {
    vi.stubGlobal('WebSocket', undefined);
    return run(
      Effect.gen(function* () {
        const { app } = yield* started;
        const stop = connect()(app);
        expect(stop).toBeTypeOf('function');
        expect(() => stop()).not.toThrow();
      }),
    );
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
