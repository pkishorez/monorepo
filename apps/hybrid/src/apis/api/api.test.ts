import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { serve } from './worker.server.ts';

/*
 * The API Worker's files answered in-process: the same bytes for every
 * range, their SHA-256 agreeing with the Worker's, and CORS open to any
 * origin. The sync and report endpoints need D1, which a deploy checks.
 * `/whoami` asks the Auth Worker, which a test cannot reach.
 */

const env = {
  DB: null as unknown as D1Database,
  AUTH_URL: 'https://auth.test',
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

  it('says who the cookie is for, and that it cannot tell when the Auth Worker is down', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    const response = await get('/whoami', { cookie: 'session=x' });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    expect(await response.text()).toContain('could not be reached');
  });

  it('shows the theme of the page it is framed in', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    const page = await (await get('/whoami')).text();
    expect(page).toContain('ui-theme:ask');
  });
});
