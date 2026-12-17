import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { serveCdn } from '../server.ts';
import type {
  CdnEnv,
  PageCache,
} from '../../../../shared/start/render/index.ts';
import { cloudflare } from '../vite.ts';
import app from './fixture/src/app.tsx';
import { posts, reads } from './fixture/src/posts.ts';
import statics from './fixture/src/static.server.ts';

const ORIGIN = 'https://cdn.test';

const fakeCache = () => {
  const kept = new Map<string, Response>();
  const cache: PageCache = {
    match: async (request) => kept.get(request.url)?.clone(),
    put: async (request, response) => void kept.set(request.url, response),
    delete: async (request) => kept.delete(request.url),
  };
  return { kept, cache };
};

const assets = {
  base: '/',
  entry: { script: '/assets/entry.js', styles: [], preloads: [] },
  views: {},
};

const fakeAssets = () => {
  const asked: Array<string> = [];
  return {
    asked,
    fetch: async (request: Request) => {
      const { pathname } = new URL(request.url);
      asked.push(pathname);
      return pathname === '/_kabuki/start.json'
        ? Response.json(assets)
        : new Response(`file ${pathname}`);
    },
  };
};

let cache: ReturnType<typeof fakeCache>;
let files: ReturnType<typeof fakeAssets>;
let waits: Array<Promise<unknown>>;
let env: CdnEnv;
const worker = serveCdn({
  app,
  statics,
  options: cloudflare(),
  cache: () => cache.cache,
});

beforeEach(() => {
  cache = fakeCache();
  files = fakeAssets();
  waits = [];
  env = { ASSETS: files, KABUKI_REVALIDATE_SECRET: 'sh' };
  reads.count = 0;
});

afterEach(() => vi.unstubAllGlobals());

const ask = async (path: string, init?: RequestInit) => {
  const response = await worker.fetch(
    new Request(`${ORIGIN}${path}`, init),
    env,
    {
      waitUntil: (promise) => void waits.push(promise),
    },
  );
  await Promise.all(waits);
  return response;
};

const purge = (body: unknown, secret = 'sh') =>
  ask('/_kabuki/revalidate', {
    method: 'POST',
    headers: { authorization: `Bearer ${secret}` },
    body: JSON.stringify(body),
  });

describe('the CDN Worker', () => {
  it('draws a page on a miss, keeps it and its Static Data, and answers the next from the cache', async () => {
    const first = await ask('/blog/hello');
    expect(first.status).toBe(200);
    expect(first.headers.get('cache-control')).toBe(
      'public, max-age=0, s-maxage=31536000',
    );
    expect(await first.text()).toContain('<h2>Hello</h2>');
    expect([...cache.kept.keys()].sort()).toEqual([
      `${ORIGIN}/_data/blog.json`,
      `${ORIGIN}/_data/blog/hello.json`,
      `${ORIGIN}/blog/hello`,
    ]);
    expect(reads.count).toBe(1);
    expect(await (await ask('/blog/hello')).text()).toContain('<h2>Hello</h2>');
    expect(await (await ask('/_data/blog/hello.json')).json()).toEqual({
      title: 'Hello',
      body: 'The first post.',
    });
    expect(reads.count).toBe(1);
  });

  it('draws Static Data on a miss, and answers a missing one 404 for a minute', async () => {
    const data = await ask('/_data/blog/two%20words.json');
    expect(await data.json()).toMatchObject({ title: 'Two words' });
    expect(cache.kept.has(`${ORIGIN}/_data/blog/two%20words.json`)).toBe(true);
    const missing = await ask('/_data/blog/nope.json');
    expect(missing.status).toBe(404);
    expect(missing.headers.get('cache-control')).toBe(
      'public, max-age=0, s-maxage=60',
    );
  });

  it('answers 404 pages for a minute, redirects with 308, and leaves files to the Static Assets', async () => {
    const lost = await ask('/nowhere');
    expect(lost.status).toBe(404);
    expect(lost.headers.get('cache-control')).toBe(
      'public, max-age=0, s-maxage=60',
    );
    const moved = await ask('/posts/hello');
    expect(moved.status).toBe(308);
    expect(moved.headers.get('location')).toBe('/blog/hello');
    for (const path of [
      '/assets/app.js',
      '/sw.js',
      '/_shell.html',
      '/_kabuki/pages.json',
    ])
      expect(await (await ask(path)).text()).toBe(`file ${path}`);
    expect(await (await ask('/blog/hello', { method: 'POST' })).text()).toBe(
      'file /blog/hello',
    );
  });

  it('forgets a page and its Static Data when told with the secret, and draws them again when asked to warm', async () => {
    await ask('/blog/hello');
    expect((await purge({ paths: ['/blog/hello'] }, 'wrong')).status).toBe(401);
    expect((await purge({ nope: true })).status).toBe(400);
    const purged = await purge({ paths: ['/blog/hello'] });
    expect(await purged.json()).toEqual({
      purged: [
        `${ORIGIN}/blog/hello`,
        `${ORIGIN}/_data/blog.json`,
        `${ORIGIN}/_data/blog/hello.json`,
      ],
      everywhere: false,
      warmed: false,
    });
    expect(cache.kept.size).toBe(0);
    await purge({ paths: ['/blog/hello'], warm: true });
    expect(cache.kept.has(`${ORIGIN}/blog/hello`)).toBe(true);
    expect(reads.count).toBe(2);
  });

  it('keeps a page under its canonical path, so a purge finds it however it was asked for', async () => {
    posts['a@b'] = { title: 'At', body: 'A slug with an at sign.' };
    try {
      expect((await ask('/blog/a@b')).status).toBe(200);
      expect(cache.kept.has(`${ORIGIN}/blog/a%40b`)).toBe(true);
      expect(await (await ask('/blog/a@b')).text()).toContain('<h2>At</h2>');
      expect(await (await ask('/blog/a%40b')).text()).toContain('<h2>At</h2>');
      expect(reads.count).toBe(1);
      await purge({ paths: ['/blog/a@b'] });
      expect(cache.kept.size).toBe(0);
    } finally {
      delete posts['a@b'];
    }
  });

  it("purges every data center through Cloudflare's API when the zone and token are set", async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return Response.json({ success: true });
    });
    env = { ...env, CF_ZONE_ID: 'zone-1', CF_PURGE_TOKEN: 'token-1' };
    const purged = await purge({ paths: ['/blog'] });
    expect((await purged.json()).everywhere).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe(
      'https://api.cloudflare.com/client/v4/zones/zone-1/purge_cache',
    );
    expect(new Headers(calls[0]!.init.headers).get('authorization')).toBe(
      'Bearer token-1',
    );
    expect(JSON.parse(String(calls[0]!.init.body))).toEqual({
      files: [`${ORIGIN}/blog`, `${ORIGIN}/_data/blog.json`],
    });
  });
});
