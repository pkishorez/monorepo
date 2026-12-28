import { createServer } from 'node:http';

import { NodeHttpServer } from '@effect/platform-node';
import { Context, Effect, Layer, Queue, Schema, Stream } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import { Rpc, RpcGroup } from 'effect/rpc';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Authz } from '../../authz/index.js';
import { guardOf } from '../callers/index.js';
import { serve, SIGN_IN_CHANGED } from '../rpc/websocket/long-running/index.js';
import { outcomeOf } from './ask.js';

const SITE = 'https://app.example.com';
const MINUTE = 60_000;

const Api = RpcGroup.make(
  Rpc.make('Who', { success: Schema.String }).pipe(Authz.required),
  Rpc.make('About', { success: Schema.String }).pipe(Authz.public),
  Rpc.make('Watch', { success: Schema.String, stream: true }).pipe(
    Authz.required,
  ),
);

class HeaderedWebSocket extends WebSocket {
  constructor(url: string, headers: Record<string, string>) {
    super(url, { headers } as never);
  }
}

const world = Effect.gen(function* () {
  const signedIn = new Map([
    ['session=ada', 'ada'],
    ['Bearer ada', 'ada'],
  ]);
  const asked: string[] = [];
  const news = yield* Queue.unbounded<string>();
  const guard = guardOf({
    name: 'Todos',
    address: 'https://api.example.com',
    authWorker: 'https://auth.example.com',
    callers: { websites: [SITE], apps: ['todos-cli'], thirdParties: 'none' },
    resolve: ({ headers }) =>
      Effect.sync(() => {
        const credential =
          headers.get('authorization') ?? headers.get('cookie') ?? '';
        asked.push(credential);
        const id = signedIn.get(credential);
        return id === undefined
          ? null
          : {
              principal: {
                kind: 'session' as const,
                user: { id, email: `${id}@example.com`, name: id },
                session: { id: `s-${id}`, expiresAt: new Date(0) },
                app: null,
              },
              refreshedCookies: [],
            };
      }),
  });
  const served = yield* Layer.build(
    HttpRouter.serve(
      serve(
        guard,
        Api,
        Api.toLayer({
          Who: () => Effect.map(Authz.User, ({ user }) => user.id),
          About: () => Effect.succeed('todos'),
          Watch: () => Stream.fromQueue(news),
        }),
        { path: '/live' },
      ),
      { disableLogger: true, disableListenLog: true },
    ).pipe(
      Layer.provideMerge(
        NodeHttpServer.layer(createServer, {
          host: '127.0.0.1',
          port: 0,
          gracefulShutdownTimeout: 100,
        }),
      ),
    ),
  );
  const address = HttpServer.formatAddress(
    Context.get(served, HttpServer.HttpServer).address,
  );

  let id = 0;
  const open = async (headers: Record<string, string>) => {
    const socket = new HeaderedWebSocket(
      `${address.replace('http', 'ws')}/live`,
      headers,
    );
    const sent: string[] = [];
    const closed: number[] = [];
    socket.addEventListener('message', ({ data }) => {
      sent.push(String(data));
      const { _tag, requestId } = JSON.parse(String(data));
      if (_tag === 'Chunk')
        socket.send(JSON.stringify({ _tag: 'Ack', requestId }));
    });
    socket.addEventListener('close', ({ code }) => closed.push(code));
    await new Promise((resolve) => socket.addEventListener('open', resolve));
    const send = (tag: string, headers: Record<string, string> = {}) =>
      socket.send(
        JSON.stringify({
          _tag: 'Request',
          id: String(++id),
          tag,
          payload: null,
          headers: Object.entries(headers),
        }),
      );
    const ask = async (tag: string, headers?: Record<string, string>) => {
      const before = sent.length;
      send(tag, headers);
      await vi.waitFor(() => expect(sent.length).toBeGreaterThan(before));
      return outcomeOf(sent[before]!);
    };
    return { sent, closed, send, ask };
  };
  return {
    asked,
    signedIn,
    open,
    publish: (text: string) => Effect.runSync(Queue.offer(news, text)),
  };
});

type World = Effect.Success<typeof world>;

const within = (test: (world: World) => Promise<void>) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.flatMap(world, (made) => Effect.promise(() => test(made))),
    ),
  );

const ADA = { cookie: 'session=ada', origin: SITE };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: 1 });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('RPC over the WebSocket of a program that keeps running', () => {
  it('knows the caller by the cookie the socket opened with, asking once', () =>
    within(async ({ open, asked }) => {
      const ada = await open(ADA);
      expect(await ada.ask('Who')).toBe('ada');
      expect(await ada.ask('Who')).toBe('ada');
      expect(asked).toEqual(['session=ada']);
      vi.setSystemTime(6 * MINUTE);
      expect(await ada.ask('Who')).toBe('ada');
      expect(asked).toHaveLength(2);
    }));

  it("knows an app by each call's own token, from any page", () =>
    within(async ({ open }) => {
      const app = await open({ origin: 'capacitor://localhost' });
      expect(await app.ask('Who', { authorization: 'Bearer ada' })).toBe('ada');
      expect(app.closed).toEqual([]);
    }));

  it('refuses the cookie of a socket another website opened, whatever a call says, and still answers public calls', () =>
    within(async ({ open, asked }) => {
      const evil = await open({ ...ADA, origin: 'https://evil.example.com' });
      expect(await evil.ask('About')).toBe('todos');
      expect(await evil.ask('Who', ADA)).toMatch(/^Forbidden: The website/);
      expect(asked).toEqual([]);
    }));

  it('never takes a cookie from a call', () =>
    within(async ({ open, asked }) => {
      const nobody = await open({ origin: SITE });
      expect(await nobody.ask('Who', ADA)).toBe('Unauthenticated');
      expect(asked).not.toContain('session=ada');
    }));

  it('answers a call for another Active Account, then ends the socket', () =>
    within(async ({ open }) => {
      const ada = await open(ADA);
      expect(await ada.ask('Who', { 'expect-user': 'ada' })).toBe('ada');
      expect(ada.closed).toEqual([]);
      expect(await ada.ask('Who', { 'expect-user': 'bob' })).toBe(
        'AccountChanged',
      );
      await vi.waitFor(() => expect(ada.closed).toEqual([SIGN_IN_CHANGED]));
    }));

  it('sends nothing more to a person who signed out, within five minutes, and leaves others be', () =>
    within(async ({ open, signedIn, publish }) => {
      const app = await open({});
      expect(await app.ask('Who', { authorization: 'Bearer ada' })).toBe('ada');
      const ada = await open(ADA);
      ada.send('Watch');
      publish('one');
      await vi.waitFor(() => expect(ada.sent).toHaveLength(1));

      signedIn.delete('session=ada');
      vi.setSystemTime(6 * MINUTE);
      publish('two');
      await vi.waitFor(() => expect(ada.closed).toEqual([SIGN_IN_CHANGED]));
      expect(ada.sent.join()).not.toContain('two');
      expect(await app.ask('Who', { authorization: 'Bearer ada' })).toBe('ada');
      expect(app.closed).toEqual([]);
    }));
});
