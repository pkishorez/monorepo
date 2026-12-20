import { describe, expect, it } from 'vitest';
import {
  BuildId,
  makeCommand,
  PAGES_CACHE,
  resolvePwaConfig,
  runtimeCacheName,
  type WorkerBuildInfo,
  workerConfigOf,
} from '../../build/index.ts';
import type { CommandBody } from '../../build/index.ts';
import { startServiceWorker } from '../worker.ts';
import { makeFakeGlobal, settle, text } from './fake-global.ts';

const build: WorkerBuildInfo = {
  buildId: BuildId.make('b1'),
  builtAt: '2026-12-20T10:00:00.000Z',
  precache: [],
  config: workerConfigOf(resolvePwaConfig({ name: 'App' })),
};

const page = (path: string, html: string, data: Array<string>) => ({
  path,
  route: 'Blog.Post',
  html,
  data,
  hash: '',
  indexable: true,
});

const MANIFEST = {
  version: 1,
  build: 'b1',
  builtAt: '2026-12-15T00:00:00.000Z',
  base: '/',
  shell: '/_shell.html',
  cdn: false,
  pages: [
    page('/blog', '/blog.html', ['/_data/blog.json']),
    page('/blog/hello', '/blog/hello.html', [
      '/_data/blog.json',
      '/_data/blog/hello.json',
    ]),
    page('/blog/broken', '/blog/broken.html', ['/_data/blog/broken.json']),
  ],
};

const FILES: Record<string, string> = {
  '/_kabuki/pages.json': JSON.stringify(MANIFEST),
  '/blog.html': '<p>blog</p>',
  '/blog/hello.html': '<p>hello</p>',
  '/blog/broken.html': '<p>broken</p>',
  '/_data/blog.json': '{"posts":1}',
  '/_data/blog/hello.json': '{"title":"Hello"}',
};

const start = (online = true) => {
  const fake = makeFakeGlobal({ active: true });
  fake.setNetwork((request) => {
    const body = FILES[new URL(request.url).pathname];
    if (!online) return Promise.reject(new TypeError('offline'));
    return body === undefined
      ? new Response('missing', { status: 404 })
      : new Response(body);
  });
  startServiceWorker(fake.global, build);
  return fake;
};

const send = async (
  fake: ReturnType<typeof makeFakeGlobal>,
  body: CommandBody,
) => {
  const replies: Array<unknown> = [];
  const event = fake.dispatch('message', {
    data: makeCommand(body),
    ports: [{ postMessage: (reply: unknown) => replies.push(reply) }],
  });
  await settle(event);
  return replies[0];
};

describe('kept pages', () => {
  it('keeps a page with its HTML and Static Data in kabuki-pages', async () => {
    const fake = start();
    expect(
      await send(fake, {
        type: 'kabuki:pages:cache',
        paths: ['/blog/hello', '/nowhere', '/blog/broken'],
      }),
    ).toEqual({
      __pwaToolkit: 1,
      type: 'kabuki:pages:cached',
      cached: ['/blog/hello'],
      failed: ['/nowhere', '/blog/broken'],
    });
    expect(fake.caches.urls(PAGES_CACHE).sort()).toEqual([
      '/_data/blog.json',
      '/_data/blog/hello.json',
      '/_kabuki/pages.json',
      '/blog/hello.html',
    ]);
    expect(await send(fake, { type: 'kabuki:pages:list' })).toEqual({
      __pwaToolkit: 1,
      type: 'kabuki:pages:kept',
      paths: ['/blog/hello'],
    });
  });

  it('reads the Pages manifest it kept when offline', async () => {
    const fake = start();
    await send(fake, { type: 'kabuki:pages:cache', paths: ['/blog'] });
    const offline = makeFakeGlobal({ active: true });
    offline.caches.caches.set(
      PAGES_CACHE,
      fake.caches.caches.get(PAGES_CACHE)!,
    );
    startServiceWorker(offline.global, build);
    expect(
      await send(offline, {
        type: 'kabuki:pages:cache',
        paths: ['/blog/hello'],
      }),
    ).toMatchObject({ cached: [], failed: ['/blog/hello'] });
    expect(await send(offline, { type: 'kabuki:pages:list' })).toMatchObject({
      paths: ['/blog'],
    });
  });

  it('drops a page and only the Static Data no kept page needs', async () => {
    const fake = start();
    await send(fake, {
      type: 'kabuki:pages:cache',
      paths: ['/blog', '/blog/hello'],
    });
    expect(
      await send(fake, { type: 'kabuki:pages:drop', paths: ['/blog/hello/'] }),
    ).toEqual({ __pwaToolkit: 1, type: 'DONE' });
    expect(fake.caches.urls(PAGES_CACHE).sort()).toEqual([
      '/_data/blog.json',
      '/_kabuki/pages.json',
      '/blog.html',
    ]);
    await send(fake, { type: 'kabuki:pages:drop', paths: 'all' });
    expect(fake.caches.caches.has(PAGES_CACHE)).toBe(false);
    expect(await send(fake, { type: 'kabuki:pages:list' })).toMatchObject({
      paths: [],
    });
  });

  it('answers Static Data from the network first, and from kabuki-pages offline', async () => {
    const fake = start();
    await send(fake, { type: 'kabuki:pages:cache', paths: ['/blog/hello'] });
    fake.setNetwork(() => new Response('{"title":"New"}'));
    expect(await text(fake.fetchEvent('/_data/blog/hello.json'))).toBe(
      '{"title":"New"}',
    );
    fake.setNetwork(() => Promise.reject(new TypeError('offline')));
    fake.caches.caches.delete(runtimeCacheName('data'));
    expect(await text(fake.fetchEvent('/_data/blog/hello.json'))).toBe(
      '{"title":"New"}',
    );
    fake.setNetwork(() => new Response('{"fresh":true}'));
    expect(await text(fake.fetchEvent('/_data/other.json'))).toBe(
      '{"fresh":true}',
    );
    expect(fake.caches.urls(PAGES_CACHE)).not.toContain('/_data/other.json');
  });

  it('refreshes shared Static Data a kept page holds when it is fetched fresh', async () => {
    const fake = start();
    await send(fake, { type: 'kabuki:pages:cache', paths: ['/blog'] });
    let n = 0;
    fake.setNetwork(() => new Response(`{"posts":${++n + 1}}`));
    const first = fake.fetchEvent('/_data/blog.json');
    expect(await text(first)).toBe('{"posts":2}');
    await settle(first);
    const kept = await (
      await fake.caches.open(PAGES_CACHE)
    ).match('/_data/blog.json');
    expect(await kept?.text()).toBe('{"posts":2}');
  });

  it('does not keep a failed or private answer over a kept copy', async () => {
    const fake = start();
    await send(fake, { type: 'kabuki:pages:cache', paths: ['/blog'] });
    for (const response of [
      () => new Response('down', { status: 503 }),
      () =>
        new Response('{"mine":1}', {
          headers: { 'cache-control': 'private' },
        }),
    ]) {
      fake.setNetwork(response);
      await settle(fake.fetchEvent('/_data/blog.json'));
      fake.caches.caches.delete(runtimeCacheName('data'));
    }
    const kept = await (
      await fake.caches.open(PAGES_CACHE)
    ).match('/_data/blog.json');
    expect(await kept?.text()).toBe('{"posts":1}');
  });

  it('checks kept pages against the new Pages manifest when a build activates', async () => {
    const fake = start();
    await send(fake, {
      type: 'kabuki:pages:cache',
      paths: ['/blog', '/blog/hello'],
    });
    const next = {
      ...MANIFEST,
      build: 'b2',
      pages: [
        {
          ...page('/blog/hello', '/blog/hello.html', [
            '/_data/blog/hello.json',
          ]),
          hash: 'h2',
        },
      ],
    };
    const files: Record<string, string> = {
      ...FILES,
      '/_kabuki/pages.json': JSON.stringify(next),
      '/blog/hello.html': '<p>hello again</p>',
    };
    fake.setNetwork((request) => {
      const body = files[new URL(request.url).pathname];
      return body === undefined
        ? new Response('missing', { status: 404 })
        : new Response(body);
    });
    await settle(fake.dispatch('activate'));
    expect(fake.caches.urls(PAGES_CACHE).sort()).toEqual([
      '/_data/blog/hello.json',
      '/_kabuki/pages.json',
      '/blog/hello.html',
    ]);
    const html = await (
      await fake.caches.open(PAGES_CACHE)
    ).match('/blog/hello.html');
    expect(await html?.text()).toBe('<p>hello again</p>');
    expect(await send(fake, { type: 'kabuki:pages:list' })).toMatchObject({
      paths: ['/blog/hello'],
    });
  });

  it('changes no kept page when it activates offline', async () => {
    const fake = start();
    await send(fake, { type: 'kabuki:pages:cache', paths: ['/blog'] });
    const before = fake.caches.urls(PAGES_CACHE).sort();
    fake.setNetwork(() => Promise.reject(new TypeError('offline')));
    await settle(fake.dispatch('activate'));
    expect(fake.caches.urls(PAGES_CACHE).sort()).toEqual(before);
  });

  it('keeps kabuki-pages when a new build activates', async () => {
    const fake = start();
    await send(fake, { type: 'kabuki:pages:cache', paths: ['/blog'] });
    await settle(fake.dispatch('activate'));
    expect(fake.caches.urls(PAGES_CACHE)).toContain('/blog.html');
  });
});
