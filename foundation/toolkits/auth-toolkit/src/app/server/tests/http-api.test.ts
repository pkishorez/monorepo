import { Effect, Layer, Schema } from 'effect';
import {
  HttpApi,
  HttpApiBuilder,
  HttpApiEndpoint,
  HttpApiGroup,
} from 'effect/http-api';
import { generateKeyPair } from 'jose';
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  createAuthClient: vi.fn(),
}));

vi.mock('better-auth/client', () => ({
  createAuthClient: mocks.createAuthClient,
}));

import { Authz } from '../../authz/index.js';
import { Guard } from '../index.js';
import { serve } from '../http-api/index.js';
import { accessTokens } from './access-tokens.js';

const ADDRESS = 'https://notes.example.com';
const SITE = 'https://app.example.com';

const Can = Authz.Permissions({
  Notes: { read: 'See your notes', write: 'Change your notes' },
});

class AdminOnly extends Authz.Policy<AdminOnly>()('AdminOnly', {
  reason: 'Admins only',
}) {}

const guard = Guard.make({
  name: 'Notes',
  authWorker: 'https://auth.example.com',
  address: ADDRESS,
  callers: { websites: [SITE], apps: ['notes-cli'], thirdParties: Can },
});

class Api extends HttpApi.make('notes-api').add(
  HttpApiGroup.make('notes')
    .add(
      HttpApiEndpoint.get('about', '/about').pipe(Authz.public),
      HttpApiEndpoint.get('read', '/notes', { success: Schema.String }).pipe(
        Authz.thirdParty(Can.Notes.read),
      ),
      HttpApiEndpoint.post('write', '/notes').pipe(
        Authz.thirdParty(Can.Notes.write),
        AdminOnly.check,
      ),
      HttpApiEndpoint.delete('purge', '/notes'),
    )
    .pipe(Authz.ownApps),
) {}

const Notes = HttpApiBuilder.group(Api, 'notes', (handlers) =>
  handlers
    .handle('about', () => Effect.void)
    .handle('read', () =>
      Effect.map(Authz.User, (principal) =>
        principal.kind === 'token' ? principal.client.id : principal.user.id,
      ),
    )
    .handle('write', () => Effect.void)
    .handle('purge', () => Effect.void),
);

const answer = serve(
  guard,
  Api,
  Notes.pipe(Layer.provide(AdminOnly.layer(() => false))),
);

const call = (
  path: string,
  headers: Record<string, string> = {},
  method = 'GET',
) => answer(new Request(`${ADDRESS}${path}`, { method, headers }));

const cookie = { cookie: 'session=abc', origin: SITE };

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.createAuthClient.mockReset();
  mocks.createAuthClient.mockReturnValue({ getSession: mocks.getSession });
  mocks.getSession.mockResolvedValue({
    data: { session: { id: 's1' }, user: { id: 'u1', email: 'u1@x.com' } },
  });
});

afterEach(() => vi.unstubAllGlobals());

describe('an HttpApi', () => {
  it('answers 200, 401, 403, 409 and 503', async () => {
    expect(await (await call('/notes', cookie)).json()).toBe('u1');
    expect((await call('/about')).status).toBe(204);
    expect((await call('/notes', cookie, 'POST')).status).toBe(403);
    expect(
      (await call('/notes', { ...cookie, 'expect-user': 'u2' })).status,
    ).toBe(409);
    expect(
      (await call('/notes', { ...cookie, origin: 'https://evil.com' })).status,
    ).toBe(403);
    mocks.getSession.mockResolvedValueOnce({ data: null, error: {} });
    expect((await call('/notes', cookie)).status).toBe(503);
    mocks.getSession.mockResolvedValueOnce({ data: null });
    expect((await call('/notes', cookie)).status).toBe(401);
  });

  it('relays every refreshed cookie on the response', async () => {
    mocks.getSession.mockImplementation(({ fetchOptions }) => {
      const headers = new Headers();
      headers.append('set-cookie', 'session=NEW; Path=/; HttpOnly');
      headers.append('set-cookie', 'session_cache=NEW; Path=/; HttpOnly');
      fetchOptions.onSuccess({ response: new Response(null, { headers }) });
      return Promise.resolve({
        data: { session: { id: 's1' }, user: { id: 'u1', email: 'u1@x.com' } },
      });
    });
    expect((await call('/notes', cookie)).headers.getSetCookie()).toEqual([
      'session=NEW; Path=/; HttpOnly',
      'session_cache=NEW; Path=/; HttpOnly',
    ]);
  });

  it('does not compile with an endpoint without a label, or without a policy given', () => {
    class Bare extends HttpApi.make('bare').add(
      HttpApiGroup.make('bare').add(HttpApiEndpoint.get('bare', '/bare')),
    ) {}
    const handlers = HttpApiBuilder.group(Bare, 'bare', (group) =>
      group.handle('bare', () => Effect.void),
    );
    // @ts-expect-error "bare" needs a label
    expect(() => serve(guard, Bare, handlers)).toThrow(
      /"bare.bare" has no label/,
    );
    // @ts-expect-error AdminOnly has no layer
    serve(guard, Api, Notes);
  });
});

describe("someone else's app", () => {
  let tokens: Awaited<ReturnType<typeof accessTokens>>;
  beforeAll(async () => {
    tokens = await accessTokens(ADDRESS);
  });
  const withToken = async (
    path: string,
    scope: string,
    method = 'GET',
    options?: Parameters<typeof tokens.mint>[1],
  ) =>
    call(
      path,
      { authorization: `Bearer ${await tokens.mint(scope, options)}` },
      method,
    );
  const page = `resource_metadata="${ADDRESS}/.well-known/oauth-protected-resource"`;

  it('makes the calls it has the permission for', async () => {
    tokens.stubKeys();
    const response = await withToken('/notes', 'notes:read');
    expect(response.status).toBe(200);
    expect(await response.json()).toBe('https://linear.app/client.json');
    expect(mocks.getSession).not.toHaveBeenCalled();
  });

  it('is told where to ask, and for what', async () => {
    tokens.stubKeys();
    mocks.getSession.mockResolvedValue({ data: null });
    const nobody = await call('/notes');
    expect(nobody.status).toBe(401);
    expect(nobody.headers.get('www-authenticate')).toBe(
      `Bearer scope="notes:read", ${page}`,
    );
    const lacking = await withToken('/notes', 'notes:write');
    expect(lacking.status).toBe(403);
    expect(lacking.headers.get('www-authenticate')).toBe(
      `Bearer error="insufficient_scope", scope="notes:read", ${page}`,
    );
  });

  it('is not told to ask again for what a policy or a closed call refuses', async () => {
    tokens.stubKeys();
    for (const response of [
      await withToken('/notes', 'notes:write', 'POST'),
      await withToken('/notes', 'notes:read notes:write', 'DELETE'),
    ]) {
      expect(response.status).toBe(403);
      expect(response.headers.has('www-authenticate')).toBe(false);
    }
  });

  it('gets nothing with a token for another API, or signed by a stranger', async () => {
    tokens.stubKeys();
    mocks.getSession.mockResolvedValue({ data: null });
    const { privateKey: key } = await generateKeyPair('EdDSA');
    for (const options of [{ audience: 'https://other.example.com' }, { key }])
      expect(
        (await withToken('/notes', 'notes:read', 'GET', options)).status,
      ).toBe(401);
  });
});
