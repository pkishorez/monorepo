import { describe, expect, it } from 'vitest';
import {
  BuildId,
  makeCommand,
  PAGES_CACHE,
  resolvePwaConfig,
  type WorkerBuildInfo,
  workerConfigOf,
} from '../../build/index.ts';
import type { CommandBody } from '../../build/index.ts';
import { startServiceWorker } from '../worker.ts';
import { makeFakeGlobal, settle, text } from './fake-global.ts';

const build: WorkerBuildInfo = {
  buildId: BuildId.make('b1'),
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

  it('answers Static Data from kabuki-pages before the network', async () => {
    const fake = start();
    await send(fake, { type: 'kabuki:pages:cache', paths: ['/blog/hello'] });
    fake.setNetwork(() => Promise.reject(new TypeError('offline')));
    expect(await text(fake.fetchEvent('/_data/blog/hello.json'))).toBe(
      '{"title":"Hello"}',
    );
    fake.setNetwork(() => new Response('{"fresh":true}'));
    expect(await text(fake.fetchEvent('/_data/other.json'))).toBe(
      '{"fresh":true}',
    );
  });

  it('keeps kabuki-pages when a new build activates', async () => {
    const fake = start();
    await send(fake, { type: 'kabuki:pages:cache', paths: ['/blog'] });
    await settle(fake.dispatch('activate'));
    expect(fake.caches.urls(PAGES_CACHE)).toContain('/blog.html');
  });
});
