import { describe, expect, it } from 'vitest';
import { memory } from '../database/memory.js';
import { makeAuthWorker } from '../service.js';
import { baseURL, config } from './fixture.js';

const createAuthWorker = (
  options: Parameters<typeof makeAuthWorker>[0],
  pages?: Parameters<typeof makeAuthWorker>[1],
) => makeAuthWorker(options, pages);

const resources = (...urls: string[]) => ({
  resources: Object.fromEntries(urls.map((url) => [url, {}])),
});

const get = (handler: (request: Request) => Promise<Response>, path: string) =>
  handler(new Request(`${baseURL}/api/auth${path}`));

describe('Authorization Server Role', () => {
  it('is off unless configured', async () => {
    const { handler } = createAuthWorker({
      ...config,
      database: memory(),
    });
    const metadata = await get(
      handler,
      '/.well-known/oauth-authorization-server',
    );
    expect(metadata.status).toBe(404);
    expect((await get(handler, '/jwks')).status).toBe(404);
  });

  it('publishes discovery metadata and keys when configured', async () => {
    const { handler } = createAuthWorker({
      ...config,
      database: memory(),
      oauth: {
        resources: {
          'https://api.example.com': { 'notes:read': 'Read notes' },
        },
      },
    });

    const metadata = await get(
      handler,
      '/.well-known/oauth-authorization-server',
    );
    expect(metadata.status).toBe(200);
    const body = (await metadata.json()) as {
      issuer: string;
      scopes_supported: string[];
      grant_types_supported: string[];
      registration_endpoint?: string;
    };
    expect(body.issuer).toBe(`${baseURL}/api/auth`);
    expect(body.scopes_supported).toContain('notes:read');
    expect(body.grant_types_supported).not.toContain(
      'urn:ietf:params:oauth:grant-type:device_code',
    );
    expect(body.registration_endpoint).toBe(
      `${baseURL}/api/auth/oauth2/register`,
    );

    const jwks = await get(handler, '/jwks');
    expect(jwks.status).toBe(200);
    expect(((await jwks.json()) as { keys: unknown[] }).keys).not.toHaveLength(
      0,
    );

    const token = await get(handler, '/token');
    expect(token.status).toBe(404);
  });

  it('serves the same metadata at the RFC 8414 path-inserted URL', async () => {
    const { handler } = createAuthWorker({
      ...config,
      database: memory(),
      oauth: resources(),
    });
    const inserted = await handler(
      new Request(`${baseURL}/.well-known/oauth-authorization-server/api/auth`),
    );
    expect(inserted.status).toBe(200);
    expect(((await inserted.json()) as { issuer: string }).issuer).toBe(
      `${baseURL}/api/auth`,
    );
  });
});

describe('Client Registration', () => {
  const selfRegistering = async () => {
    const { handler } = createAuthWorker({
      ...config,
      database: memory(),
      oauth: resources('https://mcp.example.com/mcp'),
    });
    const response = await get(
      handler,
      '/.well-known/oauth-authorization-server',
    );
    const metadata = (await response.json()) as {
      registration_endpoint?: string;
      client_id_metadata_document_supported?: boolean;
    };
    return { handler, metadata };
  };

  it('advertises both self-registration and Client ID Metadata Documents', async () => {
    const { metadata } = await selfRegistering();
    expect(metadata.client_id_metadata_document_supported).toBe(true);
    expect(metadata.registration_endpoint).toBe(
      `${baseURL}/api/auth/oauth2/register`,
    );
  });

  const register = (
    handler: (request: Request) => Promise<Response>,
    body: Record<string, unknown>,
  ) =>
    handler(
      new Request(`${baseURL}/api/auth/oauth2/register`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    );

  const inspector = {
    redirect_uris: [
      'http://localhost:6274/oauth/callback',
      'http://localhost:6274/oauth/callback/debug',
    ],
    token_endpoint_auth_method: 'none',
    grant_types: ['authorization_code', 'refresh_token'],
    response_types: ['code'],
    client_name: 'MCP Inspector',
    client_uri: 'https://github.com/modelcontextprotocol/inspector',
  };

  it('registers an MCP client unauthenticated, as a native app', async () => {
    const { handler } = await selfRegistering();
    const registered = await register(handler, inspector);
    expect(registered.status).toBe(201);
    const client = (await registered.json()) as {
      client_id: string;
      client_secret?: string;
      application_type?: string;
      redirect_uris: string[];
    };
    expect(client.client_id).toBeTruthy();
    expect(client.client_secret).toBeUndefined();
    expect(client.application_type).toBe('native');
    expect(client.redirect_uris).toEqual(inspector.redirect_uris);
  });

  it('still holds web clients to https redirects', async () => {
    const { handler } = await selfRegistering();
    const web = await register(handler, {
      ...inspector,
      redirect_uris: ['https://app.example.com/callback'],
    });
    expect(web.status).toBe(201);
    expect(
      ((await web.json()) as { application_type?: string }).application_type,
    ).toBe('web');
    const mixed = await register(handler, {
      ...inspector,
      redirect_uris: [
        'http://localhost:6274/oauth/callback',
        'http://evil.example.com/callback',
      ],
    });
    expect(mixed.status).toBe(400);
    const declaredWeb = await register(handler, {
      ...inspector,
      application_type: 'web',
    });
    expect(declaredWeb.status).toBe(400);
  });
});

describe('the pages app', () => {
  const pages = {
    assets: {
      '/_shell.html': {
        type: 'text/html; charset=utf-8',
        body: '<html>shell</html>',
      },
      '/assets/app.css': { type: 'text/css', body: 'body{}' },
      '/assets/font.woff2': { type: 'font/woff2', base64: 'AAEC' },
    },
  };
  const withPages = createAuthWorker(
    {
      ...config,
      database: memory(),
      oauth: {
        resources: {
          'https://api.example.com': { 'notes:read': 'Read your notes' },
        },
      },
    },
    pages,
  );

  it('answers every page with the App Shell, never framed, and an unknown one with a 404', async () => {
    const login = await withPages.handler(
      new Request(`${baseURL}/login?return_to=%2Fdevice`),
    );
    expect(login.status).toBe(200);
    expect(await login.text()).toBe('<html>shell</html>');
    expect(login.headers.get('content-type')).toContain('text/html');
    expect(login.headers.get('cache-control')).toBe('no-cache');
    expect(login.headers.get('content-security-policy')).toBe(
      "frame-ancestors 'none'",
    );
    const lost = await withPages.handler(new Request(`${baseURL}/nowhere`));
    expect(lost.status).toBe(404);
    expect(await lost.text()).toBe('<html>shell</html>');
    const post = await withPages.handler(
      new Request(`${baseURL}/login`, { method: 'POST' }),
    );
    expect(post.status).toBe(404);
  });

  it('serves embedded text and binary assets as immutable', async () => {
    const css = await withPages.handler(
      new Request(`${baseURL}/assets/app.css`),
    );
    expect(css.headers.get('content-type')).toBe('text/css');
    expect(css.headers.get('cache-control')).toContain('immutable');
    expect(await css.text()).toBe('body{}');
    const font = await withPages.handler(
      new Request(`${baseURL}/assets/font.woff2`),
    );
    expect(new Uint8Array(await font.arrayBuffer())).toEqual(
      new Uint8Array([0, 1, 2]),
    );
  });

  it('serves the pages with the Identity Role alone, but not discovery', async () => {
    const identityOnly = createAuthWorker(
      { ...config, database: memory() },
      pages,
    );
    const login = await identityOnly.handler(new Request(`${baseURL}/login`));
    expect(login.status).toBe(200);
    const discovery = await identityOnly.handler(
      new Request(`${baseURL}/api/auth/.well-known/oauth-authorization-server`),
    );
    expect(discovery.status).toBe(404);
  });

  it('without built pages, leaves page paths to the host', async () => {
    const bare = createAuthWorker({ ...config, database: memory() });
    const login = await bare.handler(new Request(`${baseURL}/login`));
    expect(login.status).toBe(404);
  });
});

describe('Grant revocation', () => {
  it('revokes the tokens issued under a Grant, and only its owner can', async () => {
    const { auth, handler } = createAuthWorker({
      ...config,
      database: memory(),
      oauth: resources('https://api.example.com'),
    });
    const { adapter, internalAdapter } = await auth.$context;
    const signIn = async (email: string) => {
      const user = await internalAdapter.createUser(
        { name: email, email, emailVerified: true },
        { method: 'email-password' },
      );
      const session = await internalAdapter.createSession(user.id);
      return { user, authorization: `Bearer ${session.token}` };
    };
    const owner = await signIn('ada@example.com');
    const stranger = await signIn('bob@example.com');

    await adapter.create({
      model: 'oauthClient',
      data: { clientId: 'notes-app', redirectUris: ['https://notes.dev/cb'] },
    });
    const now = new Date();
    const consent = await adapter.create<{ id: string }>({
      model: 'oauthConsent',
      data: {
        clientId: 'notes-app',
        userId: owner.user.id,
        scopes: ['openid'],
        createdAt: now,
        updatedAt: now,
      },
    });
    await adapter.create({
      model: 'oauthRefreshToken',
      data: {
        token: 'refresh-1',
        clientId: 'notes-app',
        userId: owner.user.id,
        scopes: ['openid'],
        createdAt: now,
      },
    });
    const refresh = () =>
      adapter.findOne<{ revoked: Date | null }>({
        model: 'oauthRefreshToken',
        where: [{ field: 'token', value: 'refresh-1' }],
      });
    const revoke = (authorization: string) =>
      handler(
        new Request(`${baseURL}/api/auth/oauth2/delete-consent`, {
          method: 'POST',
          headers: { authorization, 'content-type': 'application/json' },
          body: JSON.stringify({ id: consent.id }),
        }),
      );

    const listed = await handler(
      new Request(`${baseURL}/api/auth/oauth2/get-consents`, {
        headers: { authorization: owner.authorization },
      }),
    );
    expect(await listed.json()).toEqual([
      expect.objectContaining({ clientId: 'notes-app', scopes: ['openid'] }),
    ]);
    expect((await revoke(stranger.authorization)).status).toBe(401);
    expect((await refresh())?.revoked).toBeFalsy();

    expect((await revoke(owner.authorization)).status).toBe(200);
    expect((await refresh())?.revoked).toBeTruthy();
  });
});

describe('errors', () => {
  it('sends every Better Auth error to the Error Screen with its details', async () => {
    const { handler } = createAuthWorker({
      ...config,
      database: memory(),
    });
    const response = await get(
      handler,
      '/error?error=state_mismatch&error_description=Sign-in+expired',
    );
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(
      '/error?error=state_mismatch&error_description=Sign-in+expired',
    );
  });
});
