import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { serve } from './worker.server.ts';

const env = {
  DB: null as unknown as D1Database,
  AUTH_URL: 'https://auth.test',
  SITE_URL: 'https://hybrid.test',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

const get = (path: string, headers: Record<string, string> = {}) =>
  serve(new Request(`https://api.test${path}`, { headers }), env);

describe('the API Worker', () => {
  it('sends a whole file, its length said, with CORS for anyone', async () => {
    const response = await get('/files/100000');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-length')).toBe('100000');
    expect(response.headers.get('accept-ranges')).toBe('bytes');
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
    expect(response.headers.get('access-control-expose-headers')).toContain(
      'Content-Range',
    );
    expect((await response.arrayBuffer()).byteLength).toBe(100000);
  });

  it('agrees with its own SHA-256', async () => {
    const body = new Uint8Array(
      await (await get('/files/300000')).arrayBuffer(),
    );
    const { sha256 } = (await (await get('/files/300000/sha256')).json()) as {
      sha256: string;
    };
    expect(createHash('sha256').update(body).digest('hex')).toBe(sha256);
  });

  it('sends a range as the same bytes the whole file has there', async () => {
    const whole = new Uint8Array(
      await (await get('/files/200000')).arrayBuffer(),
    );
    const part = await get('/files/200000', { range: 'bytes=70000-70999' });
    expect(part.status).toBe(206);
    expect(part.headers.get('content-range')).toBe('bytes 70000-70999/200000');
    expect(new Uint8Array(await part.arrayBuffer())).toEqual(
      whole.subarray(70000, 71000),
    );
    expect((await get('/files/10', { range: 'bytes=10-' })).status).toBe(416);
  });

  it('answers a preflight that sends an Idempotency-Key', async () => {
    const response = await serve(
      new Request('https://api.test/sync', {
        method: 'OPTIONS',
        headers: {
          origin: 'https://x.test',
          'access-control-request-headers': 'idempotency-key',
        },
      }),
      env,
    );
    expect(response.status).toBe(204);
    expect(response.headers.get('access-control-allow-headers')).toContain(
      'Idempotency-Key',
    );
  });

  it('refuses a size it cannot make', async () => {
    expect((await get('/files/abc')).status).toBe(400);
  });

  it('answers who is calling only to a signed-in caller', async () => {
    const response = await get('/me');
    expect(response.status).toBe(401);
  });

  it('says the Auth Worker cannot be asked when it is down', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    const response = await get('/me', { authorization: 'Bearer token' });
    expect(response.status).toBe(503);
  });

  it('lets the site and the apps send their sign-in, and anyone else only read', async () => {
    const from = async (origin: string) =>
      (await get('/files/10', { origin })).headers;
    for (const origin of [
      'https://hybrid.test',
      'capacitor://kestack-page.invalid',
      'https://kestack-page.invalid',
      'app://app.kishore.hybrid',
    ]) {
      const headers = await from(origin);
      expect(headers.get('access-control-allow-origin')).toBe(origin);
      expect(headers.get('access-control-allow-credentials')).toBe('true');
    }
    const elsewhere = await from('https://x.test');
    expect(elsewhere.get('access-control-allow-origin')).toBe('*');
    expect(elsewhere.get('access-control-allow-credentials')).toBeNull();
  });

  it('lets a call carry the token and the expected User', async () => {
    const response = await serve(
      new Request('https://api.test/me', {
        method: 'OPTIONS',
        headers: { origin: 'capacitor://kestack-page.invalid' },
      }),
      env,
    );
    const allowed = response.headers.get('access-control-allow-headers');
    expect(allowed).toContain('Authorization');
    expect(allowed).toContain('Expect-User');
  });

  it("accepts the span headers Effect's HTTP client adds to every call", async () => {
    const response = await serve(
      new Request('https://api.test/me', {
        method: 'OPTIONS',
        headers: { origin: 'capacitor://kestack-page.invalid' },
      }),
      env,
    );
    const allowed = response.headers.get('access-control-allow-headers');
    expect(allowed).toContain('b3');
    expect(allowed).toContain('traceparent');
  });
});
