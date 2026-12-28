import { afterEach, describe, expect, it, vi } from 'vitest';
import worker from './worker.server.ts';

const env = {
  AUTH_URL: 'https://auth.test',
  SITE_URL: 'https://hybrid.test',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

const call = (path: string, init?: RequestInit) =>
  worker.fetch(new Request(`https://api.test${path}`, init), env);

const preflight = (headers: string) =>
  call('/me', {
    method: 'OPTIONS',
    headers: {
      origin: 'capacitor://kestack-page.invalid',
      'access-control-request-method': 'GET',
      'access-control-request-headers': headers,
    },
  });

describe('the API Worker', () => {
  it('answers who is calling only to a signed-in caller', async () => {
    const asked = vi.fn();
    vi.stubGlobal('fetch', asked);
    expect((await call('/me')).status).toBe(401);
    expect(asked).not.toHaveBeenCalled();
  });

  it('says the Auth Worker cannot be asked when it is down', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    const response = await call('/me', {
      headers: { authorization: 'Bearer token' },
    });
    expect(response.status).toBe(503);
  });

  it('has nothing else to call', async () => {
    for (const path of ['/', '/files/10', '/sync', '/reports']) {
      expect((await call(path)).status).toBe(404);
    }
    expect((await call('/sync', { method: 'POST' })).status).toBe(404);
  });

  it('lets only the site send its cookie', async () => {
    const from = async (origin: string) =>
      (await call('/me', { headers: { origin } })).headers;
    const site = await from('https://hybrid.test');
    expect(site.get('access-control-allow-origin')).toBe('https://hybrid.test');
    expect(site.get('access-control-allow-credentials')).toBe('true');
    const elsewhere = await from('https://x.test');
    expect(elsewhere.get('access-control-allow-origin')).toBe('*');
    expect(elsewhere.get('access-control-allow-credentials')).toBeNull();
  });

  it("lets an app send its token, the expected User and Effect's span headers", async () => {
    const response = await preflight(
      'authorization,expect-user,b3,traceparent',
    );
    expect(response.status).toBe(204);
    const allowed = response.headers.get('access-control-allow-headers');
    for (const name of ['authorization', 'expect-user', 'b3', 'traceparent']) {
      expect(allowed).toContain(name);
    }
  });
});
