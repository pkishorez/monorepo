import { Effect, Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  createAuthClient: vi.fn(),
}));

vi.mock('better-auth/client', () => ({
  createAuthClient: mocks.createAuthClient,
}));

import { Authz } from '../../authz/index.js';
import { bearer, expectUser } from '../../guard/index.js';
import { Guard } from '../index.js';
import { serve } from '../rpc/http/index.js';
import { ask } from './ask.js';

const SITE = 'https://app.example.com';

const Can = Authz.Permissions({ Todos: { read: 'See your todos' } });

const guard = Guard.make({
  name: 'Todos',
  authWorker: 'https://auth.example.com',
  address: 'https://api.example.com/rpc',
  callers: { websites: [SITE], apps: ['todos-cli'], thirdParties: Can },
});

const Api = RpcGroup.make(
  Rpc.make('Who', { success: Schema.String }).pipe(Authz.required),
  Rpc.make('Which', { success: Schema.String }).pipe(Authz.required),
  Rpc.make('About', { success: Schema.String }).pipe(Authz.public),
);
let ran = 0;
const who = Effect.map(Authz.User, (principal) => {
  ran += 1;
  return principal.user.id;
});
const answer = serve(
  guard,
  Api,
  Api.toLayer({
    Who: () => who,
    Which: () =>
      Effect.map(Authz.User, (principal) =>
        principal.kind === 'session' ? (principal.app ?? 'none') : 'token',
      ),
    About: () => Effect.succeed('todos'),
  }),
);

const sessionOf = (id: string, app?: string) => ({
  data: { session: { id: `s-${id}`, app }, user: { id, email: `${id}@x.com` } },
});
const cookie = { cookie: 'session=abc', origin: SITE };

beforeEach(() => {
  ran = 0;
  mocks.getSession.mockReset();
  mocks.createAuthClient.mockReset();
  mocks.createAuthClient.mockReturnValue({ getSession: mocks.getSession });
  mocks.getSession.mockResolvedValue(sessionOf('u1'));
});

describe('RPC over HTTP', () => {
  it('needs an Auth Worker', () => {
    for (const authWorker of [undefined, '', 'auth'])
      expect(() =>
        Guard.make({
          name: 'x',
          address: SITE,
          callers: guard.callers,
          authWorker: authWorker as string,
        }),
      ).toThrow(/authWorker/);
  });

  it('gives the handler who calls, and from which app', async () => {
    expect(await ask(answer, 'Who', { http: cookie })).toBe('u1');
    mocks.getSession.mockResolvedValue(sessionOf('u1', 'todos-cli'));
    expect(await ask(answer, 'Which', { call: bearer('abc') })).toBe(
      'todos-cli',
    );
  });

  it('answers nobody Unauthenticated, and an Auth Worker that is down Unavailable', async () => {
    mocks.getSession.mockResolvedValueOnce({ data: null });
    expect(await ask(answer, 'Who', { http: cookie })).toBe('Unauthenticated');
    mocks.getSession.mockResolvedValueOnce({
      data: null,
      error: { status: 503 },
    });
    expect(await ask(answer, 'Who', { http: cookie })).toBe('Unavailable');
    expect(ran).toBe(0);
  });

  it('never asks who makes a public call', async () => {
    expect(
      await ask(answer, 'About', {
        http: { ...cookie, origin: 'https://evil.com' },
      }),
    ).toBe('todos');
    expect(mocks.getSession).not.toHaveBeenCalled();
  });

  it('refuses a cookie from another website, whatever the call says of itself', async () => {
    expect(
      await ask(answer, 'Who', {
        http: { ...cookie, origin: 'https://evil.example.com' },
        call: { origin: SITE, 'sec-fetch-site': 'same-origin' },
      }),
    ).toMatch(/^Forbidden: The website https:\/\/evil.example.com/);
    expect(mocks.getSession).not.toHaveBeenCalled();
  });

  it('fails AccountChanged before the handler when another User is active', async () => {
    expect(
      await ask(answer, 'Who', { http: cookie, call: expectUser('u2') }),
    ).toBe('AccountChanged');
    expect(ran).toBe(0);
    expect(
      await ask(answer, 'Who', { http: cookie, call: expectUser('u1') }),
    ).toBe('u1');
    expect(
      await ask(answer, 'Who', {
        call: { ...bearer('abc'), ...expectUser('u2') },
      }),
    ).toBe('u1');
  });

  const message = (id: string, headers: Record<string, string> = {}) =>
    JSON.stringify({
      _tag: 'Request',
      id,
      tag: 'Who',
      payload: null,
      headers: Object.entries(headers),
    });
  const batch = (http: Record<string, string>, ...messages: string[]) =>
    answer(
      new Request('https://api.example.com/rpc', {
        method: 'POST',
        headers: http,
        body: `${messages.join('\n')}\n`,
      }),
    );

  it('verifies a Batched RPC Request once and relays every refreshed cookie', async () => {
    mocks.getSession.mockImplementation(({ fetchOptions }) => {
      const headers = new Headers();
      headers.append('set-cookie', 'session=NEW; Path=/; HttpOnly');
      headers.append('set-cookie', 'session_cache=NEW; Path=/; HttpOnly');
      fetchOptions.onSuccess({ response: new Response(null, { headers }) });
      return Promise.resolve(sessionOf('u1'));
    });
    const response = await batch(cookie, message('1'), message('2'));
    const body = await response.text();
    expect(mocks.getSession).toHaveBeenCalledTimes(1);
    expect(body.match(/"u1"/g)).toHaveLength(2);
    expect(response.headers.getSetCookie()).toEqual([
      'session=NEW; Path=/; HttpOnly',
      'session_cache=NEW; Path=/; HttpOnly',
    ]);
  });

  it('verifies each credential of a batch on its own', async () => {
    mocks.getSession.mockImplementation(({ fetchOptions }) =>
      Promise.resolve(
        sessionOf(
          fetchOptions.headers.authorization === 'Bearer a' ? 'ua' : 'ub',
        ),
      ),
    );
    const body = await (
      await batch({}, message('1', bearer('a')), message('2', bearer('b')))
    ).text();
    expect(mocks.getSession).toHaveBeenCalledTimes(2);
    expect(body).toContain('"ua"');
    expect(body).toContain('"ub"');
  });
});

describe('what a browser is told', () => {
  const preflight = (origin: string) =>
    answer(
      new Request('https://api.example.com/rpc', {
        method: 'OPTIONS',
        headers: {
          origin,
          'access-control-request-method': 'POST',
          'access-control-request-headers': 'content-type,authorization',
        },
      }),
    );

  it('lets a listed website send the cookie', async () => {
    const response = await preflight(SITE);
    expect(response.status).toBe(204);
    expect(Object.fromEntries(response.headers)).toMatchObject({
      'access-control-allow-origin': SITE,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type,authorization',
      vary: expect.stringContaining('Origin'),
    });
  });

  it('lets any other page call, without the cookie', async () => {
    const response = await preflight('capacitor://localhost');
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(response.headers.has('access-control-allow-credentials')).toBe(
      false,
    );
    expect(response.headers.get('access-control-allow-headers')).toBe(
      'content-type,authorization',
    );
  });

  it('says it on the answer too', async () => {
    const response = await answer(
      new Request('https://api.example.com/rpc', { headers: { origin: SITE } }),
    );
    expect(response.headers.get('access-control-allow-origin')).toBe(SITE);
    expect(response.headers.get('vary')).toContain('Origin');
  });

  it("has no page when no one else's app may call", async () => {
    const closed = serve(
      Guard.make({
        name: 'Todos',
        authWorker: 'https://auth.example.com',
        address: 'https://api.example.com/rpc',
        callers: { websites: [SITE], apps: 'none', thirdParties: 'none' },
      }),
      Api,
      Api.toLayer({
        Who: () => who,
        Which: () => Effect.succeed(''),
        About: () => Effect.succeed('todos'),
      }),
    );
    const response = await closed(
      new Request(
        'https://api.example.com/.well-known/oauth-protected-resource/rpc',
      ),
    );
    expect(response.status).toBe(404);
  });

  it("publishes its page for someone else's app", async () => {
    const response = await answer(
      new Request(
        'https://api.example.com/.well-known/oauth-protected-resource/rpc',
        { headers: { origin: 'https://inspector.example' } },
      ),
    );
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(await response.json()).toEqual({
      resource: 'https://api.example.com/rpc',
      resource_name: 'Todos',
      authorization_servers: ['https://auth.example.com/api/auth'],
      bearer_methods_supported: ['header'],
      scopes_supported: ['todos:read'],
      kestack_permissions: [{ name: 'todos:read', words: 'See your todos' }],
    });
  });
});
