import { describe, expect, it, vi } from 'vitest';
import {
  BuildId,
  precacheCacheName,
  runtimeCacheName,
} from '../../build/index.ts';
import {
  type PwaOptions,
  resolvePwaConfig,
  type WorkerBuildInfo,
  workerConfigOf,
} from '../../build/index.ts';
import { makeCommand, makeProgress } from '../../build/index.ts';
import type { StrategyRule } from '../../build/index.ts';
import type { ServiceWorkerGlobal } from '../precache/index.ts';
import { makeFakeGlobal, settle, sleep, text } from './fake-global.ts';
import { startServiceWorker } from '../worker.ts';

const BUILD = BuildId.make('b2');
const PRECACHE = precacheCacheName(BUILD);

const build = (
  options: Omit<typeof PwaOptions.Type, 'name'> = {},
): WorkerBuildInfo => ({
  buildId: BUILD,
  builtAt: '2026-12-20T10:00:00.000Z',
  precache: [
    { url: '/assets/app.js', revision: 'a1', bytes: 1 },
    { url: '/_shell.html', revision: 's1', bytes: 1 },
  ],
  config: workerConfigOf(
    resolvePwaConfig({ name: 'App', preset: 'app', ...options }),
  ),
});

const start = (
  info: WorkerBuildInfo = build(),
  options: { active?: boolean } = {},
) => {
  const fake = makeFakeGlobal({
    active: options.active ?? false,
  });
  startServiceWorker(fake.global, info);
  return fake;
};

const withPrecache = (fake: ReturnType<typeof makeFakeGlobal>) =>
  fake.caches.seed(PRECACHE, {
    '/assets/app.js': 'app-js',
    '/_shell.html': 'shell',
  });

const SHELL = `<meta name="web-platform:build-id" content="${BUILD}">`;

const aPage = (headers: Record<string, string> = {}) =>
  new Response('<!doctype html>', {
    headers: { 'content-type': 'text/html; charset=utf-8', ...headers },
  });

const startNetwork = (request: Request) =>
  new URL(request.url).pathname === '/_shell.html'
    ? new Response(SHELL)
    : new Response(`body:${new URL(request.url).pathname}`);

const sha16 = async (body: string) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body)),
    ),
    (byte) => byte.toString(16).padStart(2, '0'),
  )
    .join('')
    .slice(0, 16);

const navigate = (fake: ReturnType<typeof makeFakeGlobal>, path: string) =>
  text(fake.fetchEvent(path, { mode: 'navigate' }));

const offline = () => Promise.reject(new TypeError('offline'));

const rule = (fields: Partial<StrategyRule>): StrategyRule => ({
  match: { origin: 'same-origin', pathPrefix: '/data/' },
  strategy: 'cache-first',
  cacheName: 'data',
  ...fields,
});

describe('listeners', () => {
  it('registers every listener synchronously', () => {
    const fake = start();
    expect([...fake.listeners.keys()].sort()).toEqual([
      'activate',
      'fetch',
      'install',
      'message',
    ]);
  });
});

describe('plugins', () => {
  it('starts each plugin in order, after the PWA has its listeners, on the same global', () => {
    const fake = makeFakeGlobal();
    const started: Array<{ name: string; listeners: Array<string> }> = [];
    const plugin = (name: string) => ({
      name,
      start: (global: ServiceWorkerGlobal) => {
        expect(global).toBe(fake.global);
        started.push({ name, listeners: [...fake.listeners.keys()].sort() });
        global.addEventListener(name, () => undefined);
      },
    });
    startServiceWorker(fake.global, build(), {
      plugins: [plugin('sync'), plugin('backgroundfetchsuccess')],
    });
    const own = ['activate', 'fetch', 'install', 'message'];
    expect(started).toEqual([
      { name: 'sync', listeners: own },
      { name: 'backgroundfetchsuccess', listeners: [...own, 'sync'].sort() },
    ]);
  });

  it('logs a plugin that throws, and the PWA and the other plugins keep working', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fake = makeFakeGlobal();
    let after = false;
    startServiceWorker(fake.global, build(), {
      plugins: [
        {
          name: 'broken',
          start: () => {
            throw new Error('boom');
          },
        },
        { name: 'after', start: () => void (after = true) },
      ],
    });
    expect(after).toBe(true);
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('"broken"'),
      expect.objectContaining({ message: 'boom' }),
    );
    error.mockRestore();
    withPrecache(fake);
    expect(await text(fake.fetchEvent('/assets/app.js'))).toBe('app-js');
  });
});

describe('install', () => {
  it('saves the assets and the App Shell, and no other page, then skips waiting', async () => {
    const fake = start();
    fake.setNetwork(startNetwork);
    await settle(fake.dispatch('install'));
    expect(fake.caches.urls(PRECACHE).sort()).toEqual([
      '/__kabuki/downloaded-at',
      '/_shell.html',
      '/assets/app.js',
    ]);
    expect(fake.requests.every((r) => r.init?.cache === 'reload')).toBe(true);
    expect(fake.calls.skipWaiting).toBe(1);
  });

  it('keeps what this Build ID already saved at the same revision', async () => {
    const fake = start();
    fake.caches.seed(PRECACHE, {
      '/_shell.html': new Response('shell', {
        headers: { 'x-kabuki-revision': 's1' },
      }),
    });
    fake.setNetwork(startNetwork);
    await settle(fake.dispatch('install'));
    expect(fake.requests.map((r) => r.url)).toEqual(['/assets/app.js']);
  });

  it('downloads a Shell again when only the Shell changed and the Build ID did not', async () => {
    const fake = start();
    fake.caches.seed(PRECACHE, {
      '/_shell.html': new Response('old shell', {
        headers: { 'x-kabuki-revision': 's0' },
      }),
    });
    fake.setNetwork(startNetwork);
    await settle(fake.dispatch('install'));
    const saved = await (
      await fake.caches.open(PRECACHE)
    ).match('/_shell.html');
    expect(await saved?.text()).toBe(SHELL);
    expect(saved?.headers.get('x-kabuki-revision')).toBe('s1');
  });

  it('tells every open page how far it is, after each file', async () => {
    const fake = start(build(), { active: true });
    fake.setNetwork(startNetwork);
    await settle(fake.dispatch('install'));
    expect(fake.told).toEqual(
      [0, 1, 2].map((done) => makeProgress(BUILD, done, 2)),
    );
  });

  it('counts a file already saved as done, so a stopped download picks up where it left off', async () => {
    const fake = start(build(), { active: true });
    fake.caches.seed(PRECACHE, {
      '/_shell.html': new Response('shell', {
        headers: { 'x-kabuki-revision': 's1' },
      }),
    });
    fake.setNetwork(startNetwork);
    await settle(fake.dispatch('install'));
    expect(fake.requests.map((r) => r.url)).toEqual(['/assets/app.js']);
    expect(fake.told.at(-1)).toEqual(makeProgress(BUILD, 2, 2));
  });

  it('notes when its last file was saved, and keeps that time on a later install', async () => {
    const fake = start();
    fake.setNetwork(startNetwork);
    const stamp = async () =>
      (
        await (
          await fake.caches.open(PRECACHE)
        ).match('/__kabuki/downloaded-at')
      )?.text();
    await settle(fake.dispatch('install'));
    const first = await stamp();
    expect(Number.isNaN(Date.parse(first ?? ''))).toBe(false);
    fake.caches.seed(PRECACHE, {
      '/__kabuki/downloaded-at': new Response('2026-12-20T09:00:00.000Z'),
    });
    await settle(fake.dispatch('install'));
    expect(await stamp()).toBe('2026-12-20T09:00:00.000Z');
  });

  it('notes no time when a file fails to download', async () => {
    const fake = start();
    fake.setNetwork(() => new Response('', { status: 500 }));
    await settle(fake.dispatch('install')).catch(() => {});
    expect(fake.caches.urls(PRECACHE)).not.toContain('/__kabuki/downloaded-at');
  });

  it('waits for SKIP_WAITING when an older version is active', async () => {
    const fake = start(build(), { active: true });
    fake.setNetwork(startNetwork);
    await settle(fake.dispatch('install'));
    expect(fake.calls.skipWaiting).toBe(0);
  });

  it("asks again past every cache for a Shell another build drew, and saves this build's", async () => {
    const fake = start();
    let calls = 0;
    fake.setNetwork((request) =>
      new URL(request.url).pathname === '/_shell.html' && calls++ === 0
        ? new Response('<meta content="b1">')
        : startNetwork(request),
    );
    await settle(fake.dispatch('install'));
    const shells = fake.requests.filter((r) => r.url === '/_shell.html');
    expect(shells.map((r) => r.init?.cache)).toEqual(['reload', 'no-store']);
    const saved = await (
      await fake.caches.open(PRECACHE)
    ).match('/_shell.html');
    expect(await saved?.text()).toBe(SHELL);
  });

  it("fails install when the Shell is still another build's, and saves no Shell", async () => {
    const fake = start();
    fake.setNetwork((request) =>
      new URL(request.url).pathname === '/_shell.html'
        ? new Response('<meta content="b1">')
        : startNetwork(request),
    );
    const event = fake.dispatch('install');
    await expect(Promise.all(event.lifetimes)).rejects.toThrow(
      "another build's App Shell",
    );
    expect(fake.caches.urls(PRECACHE)).not.toContain('/_shell.html');
    expect(fake.calls.skipWaiting).toBe(0);
  });

  it('takes a Shell with no Build ID whose bytes match its revision', async () => {
    const body = '<p>no meta</p>';
    const info = build();
    const fake = start({
      ...info,
      precache: [
        { url: '/assets/app.js', revision: 'a1', bytes: 1 },
        { url: '/_shell.html', revision: await sha16(body), bytes: 1 },
      ],
    });
    fake.setNetwork((request) =>
      new URL(request.url).pathname === '/_shell.html'
        ? new Response(body)
        : startNetwork(request),
    );
    await settle(fake.dispatch('install'));
    expect(fake.caches.urls(PRECACHE)).toContain('/_shell.html');
  });

  it('fails install when a site mid-deploy answers a file it lacks with its page', async () => {
    const fake = start(build(), { active: true });
    fake.setNetwork((request) =>
      request.url.endsWith('/assets/app.js') ? aPage() : startNetwork(request),
    );
    const event = fake.dispatch('install');
    await expect(Promise.all(event.lifetimes)).rejects.toThrow(
      '/assets/app.js',
    );
    expect(fake.caches.urls(PRECACHE)).not.toContain('/assets/app.js');
  });

  it('downloads a file again when an older worker saved a page in its place', async () => {
    const fake = start();
    fake.caches.seed(PRECACHE, {
      '/assets/app.js': aPage({ 'x-kabuki-revision': 'a1' }),
    });
    fake.setNetwork(startNetwork);
    await settle(fake.dispatch('install'));
    expect(await text(fake.fetchEvent('/assets/app.js'))).toBe(
      'body:/assets/app.js',
    );
  });

  it('fails install when an asset or the App Shell fails to download', async () => {
    for (const failing of ['/assets/app.js', '/_shell.html']) {
      const fake = start();
      fake.setNetwork((request) =>
        request.url.endsWith(failing)
          ? new Response('', { status: 500 })
          : startNetwork(request),
      );
      const event = fake.dispatch('install');
      await expect(Promise.all(event.lifetimes)).rejects.toThrow(failing);
      expect(fake.calls.skipWaiting).toBe(0);
    }
  });
});

describe('activate', () => {
  it('deletes other Precaches, pages an older worker saved and orphaned Runtime Caches, then claims clients', async () => {
    const fake = start();
    const images = runtimeCacheName('images');
    fake.caches.seed(precacheCacheName(BuildId.make('b1')), { '/a': 'old' });
    fake.caches.seed(PRECACHE, { '/a': 'new' });
    fake.caches.seed(images, { '/i.png': 'img' });
    fake.caches.seed(runtimeCacheName('pages:b1'), { '/feed': 'old' });
    fake.caches.seed(runtimeCacheName('gone'), { '/x': 'x' });
    fake.caches.seed('someone-else', { '/y': 'y' });
    await settle(fake.dispatch('activate'));
    expect([...fake.caches.caches.keys()].sort()).toEqual(
      [PRECACHE, images, 'someone-else'].sort(),
    );
    expect(fake.calls.claim).toBe(1);
  });

  it.each(['installing', 'waiting'] as const)(
    "keeps every Precache while a newer build is %s, so that build's files are still there when it activates",
    async (newer) => {
      const fake = makeFakeGlobal({ active: true, newer });
      startServiceWorker(fake.global, build());
      const next = precacheCacheName(BuildId.make('b3'));
      fake.caches.seed(PRECACHE, { '/a': 'this' });
      fake.caches.seed(next, { '/a': 'next' });
      await settle(fake.dispatch('activate'));
      expect([...fake.caches.caches.keys()].sort()).toEqual(
        [PRECACHE, next].sort(),
      );
      expect(fake.calls.claim).toBe(1);
    },
  );

  it("drops the last build's Static Data from the Runtime Caches, and nothing else", async () => {
    const fake = start();
    const data = runtimeCacheName('data');
    const images = runtimeCacheName('images');
    fake.caches.seed(data, {
      '/_data/blog.json': '{"old":1}',
      '/app/_data/index.json': '{"old":1}',
    });
    fake.caches.seed(images, { '/i.png': 'img' });
    await settle(fake.dispatch('activate'));
    expect(fake.caches.urls(data)).toEqual([]);
    expect(fake.caches.urls(images)).toEqual(['/i.png']);
    fake.setNetwork(() => new Response('{"new":1}'));
    expect(await text(fake.fetchEvent('/_data/blog.json'))).toBe('{"new":1}');
  });

  it('deletes every cache under the former name, pwa-toolkit', async () => {
    const fake = start();
    fake.caches.seed(PRECACHE, { '/a': 'new' });
    fake.caches.seed('pwa-toolkit:precache:b1', { '/a': 'old' });
    fake.caches.seed('pwa-toolkit:runtime:images', { '/i.png': 'img' });
    await settle(fake.dispatch('activate'));
    expect([...fake.caches.caches.keys()]).toEqual([PRECACHE]);
  });
});

describe('fetch routing', () => {
  it('leaves non-GET, neverCache and unmatched requests to the browser', () => {
    const fake = start();
    expect(
      fake.fetchEvent('/assets/app.js', { method: 'POST' }).response,
    ).toBeUndefined();
    expect(fake.fetchEvent('/api/auth/session').response).toBeUndefined();
    expect(
      fake.fetchEvent('/api/auth/login', { mode: 'navigate' }).response,
    ).toBeUndefined();
    expect(fake.fetchEvent('/api/other').response).toBeUndefined();
  });

  it('leaves other origins to the browser, a large or ranged download included', () => {
    const fake = start(build({ strategies: [rule({})] }));
    for (const url of [
      'https://files.example.com/big.zip',
      'https://files.example.com/data/a',
      'https://files.example.com/assets/app.js',
    ]) {
      expect(fake.fetchEvent(url).response).toBeUndefined();
      expect(fake.fetchEvent(url, { mode: 'cors' }).response).toBeUndefined();
      expect(
        fake.fetchEvent(url, { mode: 'navigate' }).response,
      ).toBeUndefined();
    }
  });

  it('serves precached assets from the Precache', async () => {
    const fake = start();
    withPrecache(fake);
    expect(await text(fake.fetchEvent('/assets/app.js'))).toBe('app-js');
    expect(fake.requests).toEqual([]);
  });
});

describe('navigation', () => {
  it('answers every page with the App Shell, without the network', async () => {
    const fake = start();
    withPrecache(fake);
    fake.setNetwork(() => new Response('drawn'));
    for (const path of [
      '/',
      '/feed',
      '/blog/hello',
      '/inbox?tab=1',
      '/nowhere',
    ])
      expect(await navigate(fake, path)).toBe('shell');
    expect(fake.requests).toEqual([]);
  });

  it('answers with the App Shell offline', async () => {
    const fake = start();
    withPrecache(fake);
    fake.setNetwork(offline);
    expect(await navigate(fake, '/feed')).toBe('shell');
  });

  it("stays on this build's App Shell while an update waits", async () => {
    const fake = start(build(), { active: true });
    withPrecache(fake);
    fake.setNetwork(() => new Response('newer-build'));
    expect(await navigate(fake, '/feed')).toBe('shell');
    expect(fake.requests).toEqual([]);
  });

  it('is the network with no App Shell, as for an app not on Start', async () => {
    const fake = start();
    fake.caches.seed(PRECACHE, { '/assets/app.js': 'app-js' });
    fake.setNetwork(() => new Response('drawn'));
    expect(await navigate(fake, '/inbox')).toBe('drawn');
    const bare = start({ ...build(), precache: [] });
    bare.setNetwork(() => new Response('drawn'));
    expect(await navigate(bare, '/inbox')).toBe('drawn');
  });

  it('answers with a network error when nothing is available', async () => {
    const fake = start();
    const event = fake.fetchEvent('/feed', { mode: 'navigate' });
    expect((await event.response!).type).toBe('error');
  });

  it("leaves files, Start's own addresses and denylisted paths to the browser", () => {
    const fake = start(build({ navigation: { denylist: ['/admin'] } }));
    withPrecache(fake);
    for (const path of [
      '/og.png',
      '/files/report.pdf',
      '/_kabuki/pages.json',
      '/_shell.html',
      '/_data/blog.json',
      '/admin/x',
    ])
      expect(
        fake.fetchEvent(path, { mode: 'navigate' }).response,
      ).toBeUndefined();
  });
});

describe('Runtime Cache', () => {
  const DATA = runtimeCacheName('data');
  const counter = (fake: ReturnType<typeof makeFakeGlobal>) => {
    let n = 0;
    fake.setNetwork(() => new Response(`v${++n}`));
  };

  it('cache-first fetches once', async () => {
    const fake = start(build({ strategies: [rule({})] }));
    counter(fake);
    const first = fake.fetchEvent('/data/a');
    expect(await text(first)).toBe('v1');
    await settle(first);
    expect(await text(fake.fetchEvent('/data/a'))).toBe('v1');
    expect(fake.requests).toHaveLength(1);
  });

  it('answers Static Data from the cache at once and refreshes it behind, offline too, under a base too', async () => {
    for (const path of ['/_data/blog/hello.json', '/app/_data/index.json']) {
      const fake = start();
      counter(fake);
      const first = fake.fetchEvent(path);
      expect(await text(first)).toBe('v1');
      await settle(first);
      const second = fake.fetchEvent(path);
      expect(await text(second)).toBe('v1');
      await settle(second);
      expect(await text(fake.fetchEvent(path))).toBe('v2');
      fake.setNetwork(offline);
      expect(await text(fake.fetchEvent(path))).toBe('v2');
      expect(fake.caches.urls(DATA)).toEqual([path]);
    }
  });

  it('matches preset rules by destination', async () => {
    const fake = start();
    counter(fake);
    const event = fake.fetchEvent('/logo.png', { destination: 'image' });
    expect(await text(event)).toBe('v1');
    await settle(event);
    expect(fake.caches.urls(runtimeCacheName('images'))).toEqual(['/logo.png']);
  });

  it('network-first falls back to the cache on failure and timeout', async () => {
    const fake = start(
      build({
        strategies: [rule({ strategy: 'network-first', networkTimeoutMs: 20 })],
      }),
    );
    counter(fake);
    const first = fake.fetchEvent('/data/a');
    expect(await text(first)).toBe('v1');
    await settle(first);
    fake.setNetwork(() => Promise.reject(new TypeError('offline')));
    expect(await text(fake.fetchEvent('/data/a'))).toBe('v1');
    fake.setNetwork(() => sleep(100).then(() => new Response('late')));
    const slow = fake.fetchEvent('/data/a');
    expect(await text(slow)).toBe('v1');
    await settle(slow);
    expect(
      await (
        await fake.caches.open(DATA)
      )
        .match('/data/a')
        .then((r) => r?.text()),
    ).toBe('late');
  });

  it('stale-while-revalidate answers from the cache and refreshes it', async () => {
    const fake = start(
      build({ strategies: [rule({ strategy: 'stale-while-revalidate' })] }),
    );
    counter(fake);
    const first = fake.fetchEvent('/data/a');
    expect(await text(first)).toBe('v1');
    await settle(first);
    const second = fake.fetchEvent('/data/a');
    expect(await text(second)).toBe('v1');
    await settle(second);
    expect(await text(fake.fetchEvent('/data/a'))).toBe('v2');
  });

  it('network-only never caches; cache-only never fetches', async () => {
    const fake = start(
      build({
        strategies: [
          rule({
            strategy: 'network-only',
            match: { origin: 'same-origin', pathPrefix: '/net/' },
          }),
          rule({ strategy: 'cache-only', cacheName: 'fixed' }),
        ],
      }),
    );
    counter(fake);
    const net = fake.fetchEvent('/net/a');
    expect(await text(net)).toBe('v1');
    await settle(net);
    expect(fake.caches.caches.size).toBe(0);
    expect((await fake.fetchEvent('/data/a').response!).type).toBe('error');
    fake.caches.seed(runtimeCacheName('fixed'), { '/data/a': 'saved' });
    expect(await text(fake.fetchEvent('/data/a'))).toBe('saved');
    expect(fake.requests).toHaveLength(1);
  });

  it('does not save failed responses', async () => {
    const fake = start(build({ strategies: [rule({})] }));
    fake.setNetwork(() => new Response('boom', { status: 500 }));
    const event = fake.fetchEvent('/data/a');
    expect((await event.response!).status).toBe(500);
    await settle(event);
    expect(fake.caches.urls(DATA)).toEqual([]);
  });

  it('saves nothing meant for one visitor', async () => {
    const fake = start(build({ strategies: [rule({})] }));
    const answers = [
      { 'cache-control': 'private, max-age=60' },
      { 'cache-control': 'no-store' },
      { vary: 'Accept-Encoding, Cookie' },
      { vary: '*' },
    ];
    for (const [index, headers] of answers.entries()) {
      fake.setNetwork(() => new Response('mine', { headers }));
      await settle(fake.fetchEvent(`/data/${index}`));
    }
    fake.setNetwork(
      () => new Response('public', { headers: { vary: 'Accept' } }),
    );
    await settle(fake.fetchEvent('/data/shared'));
    expect(fake.caches.urls(DATA)).toEqual(['/data/shared']);
  });

  it('saves no answer to a request that carries credentials in a header', async () => {
    const fake = start(build({ strategies: [rule({})] }));
    fake.setNetwork(() => new Response('mine'));
    const request = new Request('https://app.test/data/a', {
      headers: { authorization: 'Bearer x' },
    });
    await settle(fake.dispatch('fetch', { request }));
    expect(fake.caches.urls(DATA)).toEqual([]);
  });

  it('trims to maxEntries, oldest first', async () => {
    const fake = start(build({ strategies: [rule({ maxEntries: 2 })] }));
    counter(fake);
    for (const path of ['/data/a', '/data/b', '/data/c'])
      await settle(fake.fetchEvent(path));
    expect(fake.caches.urls(DATA)).toEqual(['/data/b', '/data/c']);
  });

  it('treats entries older than maxAgeSeconds as missing', async () => {
    const fake = start(build({ strategies: [rule({ maxAgeSeconds: 60 })] }));
    counter(fake);
    fake.caches.seed(DATA, {
      '/data/old': new Response('stale', {
        headers: { 'x-web-platform-cached-at': String(Date.now() - 120_000) },
      }),
      '/data/new': new Response('fresh', {
        headers: { 'x-web-platform-cached-at': String(Date.now()) },
      }),
    });
    expect(await text(fake.fetchEvent('/data/old'))).toBe('v1');
    expect(await text(fake.fetchEvent('/data/new'))).toBe('fresh');
  });
});

describe('commands', () => {
  const send = (fake: ReturnType<typeof makeFakeGlobal>, data: unknown) => {
    const replies: Array<unknown> = [];
    const event = fake.dispatch('message', {
      data,
      ports: [{ postMessage: (reply: unknown) => replies.push(reply) }],
    });
    return settle(event).then(() => replies);
  };

  it('answers SKIP_WAITING on the port', async () => {
    const fake = start();
    expect(await send(fake, makeCommand('SKIP_WAITING'))).toEqual([
      { __pwaToolkit: 1, type: 'DONE' },
    ]);
    expect(fake.calls.skipWaiting).toBe(1);
  });

  it('answers which version it holds, when it was built, and each file with its size', async () => {
    const fake = start();
    expect(await send(fake, makeCommand({ type: 'kabuki:version' }))).toEqual([
      {
        __pwaToolkit: 1,
        type: 'kabuki:version',
        buildId: BUILD,
        builtAt: '2026-12-20T10:00:00.000Z',
        files: [
          { url: '/assets/app.js', bytes: 1 },
          { url: '/_shell.html', bytes: 1 },
        ],
      },
    ]);
  });

  it('answers when it finished downloading, once it has', async () => {
    const fake = start();
    fake.setNetwork(startNetwork);
    await settle(fake.dispatch('install'));
    const [reply] = (await send(
      fake,
      makeCommand({ type: 'kabuki:version' }),
    )) as Array<{ downloadedAt?: string }>;
    expect(Number.isNaN(Date.parse(reply?.downloadedAt ?? ''))).toBe(false);
  });

  it('ignores unknown types and foreign messages', async () => {
    const fake = start();
    expect(await send(fake, { __pwaToolkit: 1, type: 'GET_BUILD_ID' })).toEqual(
      [],
    );
    expect(await send(fake, { __pwaToolkit: 2, type: 'SKIP_WAITING' })).toEqual(
      [],
    );
    expect(await send(fake, { hello: 'world' })).toEqual([]);
  });
});
