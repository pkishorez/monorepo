import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { memory } from '../database/memory.js';
import { makeAuthWorker } from '../service.js';
import { baseURL, config } from './fixture.js';
import { API, onlineWorld, putApi } from './third-party.js';

const createAuthWorker = (
  options: Parameters<typeof makeAuthWorker>[0],
  pages?: Parameters<typeof makeAuthWorker>[1],
) => makeAuthWorker(options, pages);

const get = (handler: (request: Request) => Promise<Response>, path: string) =>
  handler(new Request(`${baseURL}/api/auth${path}`));

beforeEach(() => {
  onlineWorld();
  putApi(API, 'Notes API', { 'notes:read': 'Read your notes' });
});

afterEach(() => vi.unstubAllGlobals());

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
      thirdPartyApis: [API],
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
    expect(body.registration_endpoint).toBeUndefined();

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
      thirdPartyApis: [API],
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
      thirdPartyApis: [API],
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
