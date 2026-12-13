import { Effect, Layer, Schema, Stream } from 'effect';
import { HttpRouter } from 'effect/http';
import {
  Rpc,
  RpcClient,
  RpcGroup,
  RpcSerialization,
  RpcServer,
} from 'effect/rpc';
import { afterEach, expect, it, vi } from 'vitest';
import { SESSION_PATH } from '@kestack/connect-protocol/forward';
import {
  type FetchPart,
  HostRefused,
  HostRpc,
  noAgents,
  type HostState,
  noPhone,
  zeroInsets,
} from '@kestack/connect-protocol/frame';
import { liveLine } from '@kestack/connect-protocol/live';
import { server as portServer } from '@kestack/rpc-toolkit/rpc/message-port';
import { Host, type Session, Transport, Transports } from '../ui/index.ts';
import { framedHost } from '../ui/services/host/real/index.ts';

const Sums = RpcGroup.make(
  Rpc.make('Add', {
    payload: { a: Schema.Number, b: Schema.Number },
    success: Schema.Number,
  }),
);

const DOOR = 'https://todos-plugin.k.app';

const doorOf = () => {
  const lines: Array<ReadableStreamDefaultController<Uint8Array>> = [];
  const line = (version: string) =>
    new TextEncoder().encode(
      liveLine({
        todos: {
          version,
          title: 'Todos',
          status: { _tag: 'Ready' },
          update: null,
        },
      }),
    );
  const rpc = HttpRouter.toWebHandler(
    RpcServer.layerHttp({
      group: Sums,
      path: '/c/mac/rpc',
      protocol: 'http',
    }).pipe(
      Layer.provide(RpcSerialization.layerNdjson),
      Layer.provide(Sums.toLayer({ Add: ({ a, b }) => Effect.succeed(a + b) })),
    ),
    { disableLogger: true },
  );
  const answer = (request: Request): Promise<Response> | Response => {
    const pathname = new URL(request.url).pathname.replace(/(.)\/+$/, '$1');
    if (pathname === SESSION_PATH)
      return Response.json({
        account: 'ada',
        ui: '1.0.0',
        computers: [
          {
            id: 'mac',
            name: 'Mac',
            online: true,
            version: '1.0.0',
            status: { _tag: 'Ready' },
          },
        ],
      });
    if (pathname === '/c/mac/live')
      return new Response(
        new ReadableStream<Uint8Array>({
          start: (controller) => {
            lines.push(controller);
            controller.enqueue(line('1.0.0'));
          },
        }),
        { headers: { 'content-type': 'application/x-ndjson' } },
      );
    if (pathname === '/c/mac/rpc')
      return request
        .arrayBuffer()
        .then((body) =>
          rpc.handler(
            new Request(`${DOOR}${pathname}`, { method: 'POST', body }),
          ),
        );
    return new Response('none', { status: 404 });
  };
  return {
    answer,
    say: (version: string) => {
      for (const each of lines) each.enqueue(line(version));
    },
    dispose: rpc.dispose,
  };
};

const hubOf = (
  door: ReturnType<typeof doorOf>,
  told: Partial<HostState> = {},
) => {
  const relayed: Array<string> = [];
  const state: HostState = {
    insets: zeroInsets,
    offers: noPhone,
    downloads: [],
    links: [],
    page: { stage: null, plugin: 'todos', zone: 'k.app' },
    calls: 'relay',
    ...told,
  };
  const handlers = HostRpc.toLayer({
    ...noAgents('no agents here'),
    Watch: () => Stream.concat(Stream.make(state), Stream.never),
    Ready: () => Effect.void,
    SetFills: () => Effect.void,
    Feel: () => Effect.void,
    Notify: () => Effect.void,
    Download: () => Effect.fail(new HostRefused({ why: 'none' })),
    ReadDownload: () => Effect.fail(new HostRefused({ why: 'none' })),
    RemoveDownload: () => Effect.void,
    CheckForUpdate: () => Effect.void,
    UpdateNow: () => Effect.void,
    OpenSettings: () => Effect.void,
    TakeLink: () => Effect.void,
    Fetch: ({ method, path, headers, body }) =>
      Stream.unwrap(
        Effect.map(
          Effect.promise(async () => {
            relayed.push(`${method} ${path}`);
            return door.answer(
              new Request(`${DOOR}${path}`, {
                method,
                headers: { ...headers, authorization: 'Bearer device' },
                ...(body === undefined ? {} : { body: body.slice() }),
              }),
            );
          }),
          (answer): Stream.Stream<FetchPart, HostRefused> =>
            Stream.concat(
              Stream.make<[FetchPart]>({
                _tag: 'Head',
                status: answer.status,
                headers: Object.fromEntries(answer.headers.entries()),
              }),
              answer.body === null
                ? Stream.empty
                : Stream.fromReadableStream({
                    evaluate: () => answer.body!,
                    onError: (cause) => new HostRefused({ why: String(cause) }),
                  }).pipe(
                    Stream.map((bytes): FetchPart => ({
                      _tag: 'Bytes',
                      bytes: new Uint8Array(bytes),
                    })),
                  ),
            ),
        ),
      ),
  });
  return { relayed, handlers };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

it('reaches its door only through the Hub when the Hub says relay: an RPC call and a live line', async () => {
  vi.stubGlobal('fetch', () => {
    throw new Error('a relayed page never fetches by itself');
  });
  const door = doorOf();
  const hub = hubOf(door);
  const channel = new MessageChannel();

  const seen = await Effect.scoped(
    Effect.gen(function* () {
      yield* Layer.build(
        portServer(HostRpc, channel.port2).pipe(Layer.provide(hub.handlers)),
      );
      const host = yield* Host;
      const page = yield* host.page;
      const transport = yield* Layer.build(Transports.over(host.fetch));
      return yield* Effect.gen(function* () {
        const { protocol, session } = yield* Transport;
        const sum = yield* RpcClient.make(Sums).pipe(
          Effect.flatMap((client) => client.Add({ a: 2, b: 3 })),
          Effect.provide(protocol('mac')),
        );
        let shown: Session | undefined;
        yield* Effect.forkScoped(
          Stream.runForEach(session, (now) =>
            Effect.sync(() => void (shown = now)),
          ),
        );
        yield* Effect.promise(() =>
          vi.waitFor(() => {
            expect(shown?.computers[0]?.version).toBe('1.0.0');
            expect(hub.relayed).toContain('POST /c/mac/live');
          }),
        );
        door.say('1.1.0');
        yield* Effect.promise(() =>
          vi.waitFor(() => expect(shown?.computers[0]?.version).toBe('1.1.0')),
        );
        return { page, sum };
      }).pipe(Effect.provideContext(transport));
    }).pipe(Effect.provide(framedHost(channel.port1))),
  ).pipe(Effect.runPromise);

  expect(seen.page).toEqual({ stage: null, plugin: 'todos', zone: 'k.app' });
  expect(seen.sum).toBe(5);
  expect(hub.relayed).toEqual(
    expect.arrayContaining([
      'POST /c/mac/rpc/',
      `GET ${SESSION_PATH}`,
      'POST /c/mac/live',
    ]),
  );
  channel.port1.close();
  channel.port2.close();
  await door.dispose();
});

it('stops a relayed live line when the page stops reading it', async () => {
  const door = doorOf();
  const hub = hubOf(door);
  const channel = new MessageChannel();
  const read = await Effect.scoped(
    Effect.gen(function* () {
      yield* Layer.build(
        portServer(HostRpc, channel.port2).pipe(Layer.provide(hub.handlers)),
      );
      const host = yield* Host;
      const stop = new AbortController();
      const answer = yield* Effect.promise(() =>
        host.fetch('/c/mac/live', { method: 'POST', signal: stop.signal }),
      );
      const reader = answer.body!.getReader();
      const first = yield* Effect.promise(() => reader.read());
      stop.abort();
      const after = yield* Effect.promise(() =>
        reader.read().then(
          () => 'read',
          (error: unknown) => (error as Error).name,
        ),
      );
      const elsewhere = yield* Effect.promise(() =>
        host.fetch('//evil.test/c/x').then(
          () => 'fetched',
          (error: unknown) => (error as Error).message,
        ),
      );
      return {
        elsewhere,
        status: answer.status,
        type: answer.headers.get('content-type'),
        first: new TextDecoder().decode(first.value),
        after,
      };
    }).pipe(Effect.provide(framedHost(channel.port1))),
  ).pipe(Effect.runPromise);

  expect(read.status).toBe(200);
  expect(read.type).toBe('application/x-ndjson');
  expect(read.first).toContain('1.0.0');
  expect(read.after).toBe('AbortError');
  expect(read.elsewhere).toContain('is not on this page’s door');
  channel.port1.close();
  channel.port2.close();
  await door.dispose();
});

it('relays from a page the phone serves, even when the Hub says direct, and takes its page from the Hub', async () => {
  vi.stubGlobal('location', {
    href: 'kestack-page://todos/index.html',
    hostname: 'todos',
  });
  vi.stubGlobal('fetch', () => {
    throw new Error('a local page never fetches by itself');
  });
  const door = doorOf();
  const hub = hubOf(door, { calls: 'direct' });
  const channel = new MessageChannel();
  const seen = await Effect.scoped(
    Effect.gen(function* () {
      yield* Layer.build(
        portServer(HostRpc, channel.port2).pipe(Layer.provide(hub.handlers)),
      );
      const host = yield* Host;
      const answer = yield* Effect.promise(() => host.fetch(SESSION_PATH));
      return {
        page: yield* host.page,
        account: (yield* Effect.promise(() => answer.json())).account,
      };
    }).pipe(Effect.provide(framedHost(channel.port1))),
  ).pipe(Effect.runPromise);
  expect(seen).toEqual({
    page: { stage: null, plugin: 'todos', zone: 'k.app' },
    account: 'ada',
  });
  expect(hub.relayed).toEqual([`GET ${SESSION_PATH}`]);
  channel.port1.close();
  channel.port2.close();
  await door.dispose();
});

it('opens on its own when the Hub’s Watch fails before it says anything', async () => {
  const door = doorOf();
  const hub = hubOf(door);
  const channel = new MessageChannel();
  const failing = HostRpc.toLayer({
    ...noAgents('no agents here'),
    Watch: () => Stream.die(new Error('the Hub closed its watch')),
    Ready: () => Effect.void,
    SetFills: () => Effect.void,
    Feel: () => Effect.void,
    Notify: () => Effect.void,
    Download: () => Effect.fail(new HostRefused({ why: 'none' })),
    ReadDownload: () => Effect.fail(new HostRefused({ why: 'none' })),
    RemoveDownload: () => Effect.void,
    CheckForUpdate: () => Effect.void,
    UpdateNow: () => Effect.void,
    OpenSettings: () => Effect.void,
    TakeLink: () => Effect.void,
    Fetch: () => Stream.fail(new HostRefused({ why: 'none' })),
  });
  void hub;
  const seen = await Effect.scoped(
    Effect.gen(function* () {
      yield* Layer.build(
        portServer(HostRpc, channel.port2).pipe(Layer.provide(failing)),
      );
      const host = yield* Host;
      const offers = yield* host.offers;
      const state = yield* Stream.runHead(host.state);
      return {
        offers,
        insets: state._tag === 'Some' ? state.value.insets : null,
      };
    }).pipe(
      Effect.provide(framedHost(channel.port1)),
      Effect.timeout('2 seconds'),
    ),
  ).pipe(Effect.runPromise);
  expect(seen).toEqual({ offers: noPhone, insets: zeroInsets });
  channel.port1.close();
  channel.port2.close();
  await door.dispose();
});
