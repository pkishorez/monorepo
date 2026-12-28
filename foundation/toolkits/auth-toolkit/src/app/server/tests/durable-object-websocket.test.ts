import * as Cloudflare from '@alchemy.run/cloudflare';
import {
  fakeDurableObject,
  workerdGlobals,
  type FakeDurableObject,
  type FakeSocket,
} from '@kestack/rpc-toolkit/rpc/websocket/durable-object/fake';
import { Effect, Queue, Schema, Stream } from 'effect';
import { HttpServerRequest } from 'effect/http';
import { Rpc, RpcGroup } from 'effect/rpc';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Authz } from '../../authz/index.js';
import type { Principal } from '../../guard/index.js';
import { guardOf } from '../callers/index.js';
import {
  serve,
  SIGN_IN_CHANGED,
} from '../rpc/websocket/durable-object/index.js';
import { outcomeOf } from './ask.js';

const SITE = 'https://app.example.com';
const MINUTE = 60_000;

const Can = Authz.Permissions({ Todos: { read: 'See your todos' } });

const Api = RpcGroup.make(
  Rpc.make('Who', { success: Schema.String }).pipe(Authz.required),
  Rpc.make('About', { success: Schema.String }).pipe(Authz.public),
  Rpc.make('Watch', { success: Schema.String, stream: true }).pipe(
    Authz.required,
  ),
);

const person = (id: string): Principal => ({
  kind: 'session',
  user: { id, email: `${id}@example.com`, name: id },
  session: { id: `s-${id}`, expiresAt: new Date(0) },
  app: null,
});

const inside = <A, E>(
  { state }: FakeDurableObject,
  effect: Effect.Effect<A, E, any>,
) =>
  Effect.runPromise(
    Effect.provideService(
      effect,
      Cloudflare.DurableObjectState,
      state,
    ) as Effect.Effect<A, E>,
  );

const world = () => {
  const signedIn = new Map([
    ['session=ada', 'ada'],
    ['session=bob', 'bob'],
    ['Bearer ada', 'ada'],
  ]);
  const asked: string[] = [];
  let news = Effect.runSync(Queue.unbounded<string>());
  let down = false;
  let held: Promise<void> | undefined;
  const expiries = new Map<string, number>();
  const guard = guardOf({
    name: 'Todos',
    address: 'https://api.example.com',
    authWorker: 'https://auth.example.com',
    callers: { websites: [SITE], apps: ['todos-cli'], thirdParties: Can },
    resolve: ({ headers }) =>
      Effect.suspend(() => {
        const credential =
          headers.get('authorization') ?? headers.get('cookie') ?? '';
        asked.push(credential);
        if (down) return Effect.fail(new Error('down'));
        const answer = Effect.sync(() => {
          const id = signedIn.get(credential);
          return id === undefined
            ? null
            : {
                principal: person(id),
                refreshedCookies: [],
                expiresAt: expiries.get(credential),
              };
        });
        const waiting = held;
        return waiting === undefined
          ? answer
          : Effect.andThen(
              Effect.promise(() => waiting),
              answer,
            );
      }),
  });
  const boot = (object: FakeDurableObject) => {
    const heard = Effect.runSync(Queue.unbounded<string>());
    news = heard;
    return inside(
      object,
      serve(
        guard,
        Api,
        Api.toLayer({
          Who: () => Effect.map(Authz.User, ({ user }) => user.id),
          About: () => Effect.succeed('todos'),
          Watch: () => Stream.fromQueue(heard),
        }),
      ),
    );
  };
  type Server = Awaited<ReturnType<typeof boot>>;
  const open = async (headers: Record<string, string>) => {
    const object = fakeDurableObject();
    const server = await boot(object);
    await inside(
      object,
      server.fetch.pipe(
        Effect.provideService(
          HttpServerRequest.HttpServerRequest,
          HttpServerRequest.fromWeb(
            new Request('https://api.example.com', { headers }),
          ),
        ),
      ),
    );
    return { object, target: object.sockets[0]!, server };
  };
  let id = 0;
  const send = (
    { target, server }: { target: FakeSocket; server: Server },
    tag: string,
    headers: Record<string, string> = {},
  ) =>
    Effect.runPromise(
      server.webSocketMessage(
        target.socket,
        JSON.stringify({
          _tag: 'Request',
          id: String(++id),
          tag,
          payload: null,
          headers: Object.entries(headers),
        }),
      ),
    );
  const ask = async (
    on: { target: FakeSocket; server: Server },
    tag: string,
    headers?: Record<string, string>,
  ) => {
    const before = on.target.sent.length;
    await send(on, tag, headers);
    await vi.waitFor(() =>
      expect(on.target.sent.length).toBeGreaterThan(before),
    );
    return outcomeOf(on.target.sent[before]!);
  };
  return {
    asked,
    boot,
    open,
    send,
    ask,
    signedIn,
    expiries,
    hold: () => {
      const gate = Promise.withResolvers<void>();
      held = gate.promise;
      return () => {
        held = undefined;
        gate.resolve();
      };
    },
    publish: (text: string) => Effect.runSync(Queue.offer(news, text)),
    fail: () => {
      down = true;
    },
  };
};

const cookie = (who: string, origin = SITE) => ({
  cookie: `session=${who}`,
  origin,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: 1 });
  for (const [name, value] of Object.entries(workerdGlobals))
    vi.stubGlobal(name, value);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('RPC over the WebSocket of a Durable Object', () => {
  it('knows the caller by the cookie the socket opened with, asking once', async () => {
    const { open, ask, asked } = world();
    const ada = await open(cookie('ada'));
    expect(await ask(ada, 'Who')).toBe('ada');
    expect(await ask(ada, 'Who')).toBe('ada');
    expect(asked).toEqual(['session=ada']);
    vi.setSystemTime(6 * MINUTE);
    expect(await ask(ada, 'Who')).toBe('ada');
    expect(asked).toHaveLength(2);
  });

  it("knows an app by each call's own token, from any page", async () => {
    const { open, ask } = world();
    const app = await open({ origin: 'capacitor://localhost' });
    expect(await ask(app, 'Who', { authorization: 'Bearer ada' })).toBe('ada');
    expect(app.target.closed).toEqual([]);
  });

  it('forgets the cookie of a socket that opened with an authorization too', async () => {
    const { open, ask, asked } = world();
    for (const authorization of ['', 'Bearer nobody']) {
      const both = await open({ ...cookie('ada'), authorization });
      expect(await ask(both, 'Who')).toMatch(/^Unauthenticated/);
    }
    expect(asked).not.toContain('session=ada');
  });

  it('refuses the cookie of a socket another website opened, and still answers public calls', async () => {
    const { open, ask, asked } = world();
    const evil = await open(cookie('ada', 'https://evil.example.com'));
    expect(await ask(evil, 'About')).toBe('todos');
    expect(
      await ask(evil, 'Who', { origin: SITE, cookie: 'session=ada' }),
    ).toMatch(/^Forbidden: The website/);
    expect(asked).toEqual([]);
  });

  it('answers a call for another Active Account, then ends the socket', async () => {
    const { open, ask } = world();
    const ada = await open(cookie('ada'));
    expect(await ask(ada, 'Who', { 'expect-user': 'ada' })).toBe('ada');
    expect(ada.target.closed).toEqual([]);
    expect(await ask(ada, 'Who', { 'expect-user': 'bob' })).toBe(
      'AccountChanged',
    );
    await vi.waitFor(() =>
      expect(ada.target.closed.map(({ code }) => code)).toEqual([
        SIGN_IN_CHANGED,
      ]),
    );
  });

  it('ends a socket opened before anyone signed in at its first signed call', async () => {
    const { open, ask } = world();
    const nobody = await open({ origin: SITE });
    expect(await ask(nobody, 'Who', { 'expect-user': 'ada' })).toBe(
      'Unauthenticated',
    );
    await vi.waitFor(() =>
      expect(nobody.target.closed.map(({ code }) => code)).toEqual([
        SIGN_IN_CHANGED,
      ]),
    );
  });

  it('sends nothing more to a person who signed out, within five minutes', async () => {
    const { open, send, publish, signedIn } = world();
    const ada = await open(cookie('ada'));
    await send(ada, 'Watch');
    publish('one');
    await vi.waitFor(() => expect(ada.target.sent).toHaveLength(1));

    signedIn.delete('session=ada');
    vi.setSystemTime(6 * MINUTE);
    publish('two');
    await vi.waitFor(() =>
      expect(ada.target.closed.map(({ code }) => code)).toEqual([
        SIGN_IN_CHANGED,
      ]),
    );
    expect(ada.target.sent.join()).not.toContain('two');
  });

  it('sends nothing more when it cannot find out who is there', async () => {
    const { open, send, publish, fail } = world();
    const ada = await open(cookie('ada'));
    await send(ada, 'Watch');
    publish('one');
    await vi.waitFor(() => expect(ada.target.sent).toHaveLength(1));
    fail();
    vi.setSystemTime(6 * MINUTE);
    publish('two');
    await vi.waitFor(() =>
      expect(ada.target.closed.map(({ code }) => code)).toEqual([
        SIGN_IN_CHANGED,
      ]),
    );
    expect(ada.target.sent.join()).not.toContain('two');
  });

  it('sends nothing more while a call is finding out that the person signed out', async () => {
    const { open, send, publish, signedIn, hold, asked } = world();
    const ada = await open(cookie('ada'));
    await send(ada, 'Watch');
    publish('one');
    await vi.waitFor(() => expect(ada.target.sent).toHaveLength(1));

    signedIn.delete('session=ada');
    vi.setSystemTime(6 * MINUTE);
    const release = hold();
    const calling = send(ada, 'Who');
    await vi.waitFor(() => expect(asked).toHaveLength(2));
    publish('two');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(ada.target.sent.join()).not.toContain('two');
    release();
    await calling;
    await vi.waitFor(() =>
      expect(ada.target.closed.map(({ code }) => code)).toEqual([
        SIGN_IN_CHANGED,
      ]),
    );
    expect(ada.target.sent.join()).not.toContain('two');
  });

  it('sends nothing more once an Access Token has expired', async () => {
    const { open, send, publish, signedIn, expiries } = world();
    expiries.set('Bearer ada', MINUTE);
    const app = await open({});
    await send(app, 'Watch', { authorization: 'Bearer ada' });
    publish('one');
    await vi.waitFor(() => expect(app.target.sent).toHaveLength(1));

    signedIn.delete('Bearer ada');
    vi.setSystemTime(2 * MINUTE);
    publish('two');
    await vi.waitFor(() =>
      expect(app.target.closed.map(({ code }) => code)).toEqual([
        SIGN_IN_CHANGED,
      ]),
    );
    expect(app.target.sent.join()).not.toContain('two');
  });

  it('asks again as it wakes, and a person who signed out in its sleep gets nothing', async () => {
    for (const signedOut of [false, true]) {
      const { boot, open, send, publish, signedIn, asked } = world();
      const ada = await open(cookie('ada'));
      await send(ada, 'Watch');
      await vi.waitFor(() => expect(asked).toHaveLength(1));

      if (signedOut) signedIn.delete('session=ada');
      const asleep = ada.object.sleep();
      const woken = asleep.sockets[0]!;
      await boot(asleep);
      await vi.waitFor(() => expect(asked).toHaveLength(2));
      publish('news');
      publish('news');
      if (signedOut) {
        await vi.waitFor(() =>
          expect(woken.closed.map(({ code }) => code)).toEqual([
            SIGN_IN_CHANGED,
          ]),
        );
        expect(woken.sent.join()).not.toContain('news');
      } else {
        await vi.waitFor(() => expect(woken.sent.join()).toContain('news'));
        expect(woken.closed).toEqual([]);
      }
    }
  });
});
