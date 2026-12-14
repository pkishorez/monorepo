import { afterEach, describe, expect, it, vi } from 'vitest';
import { commandReply, PAGES_CACHE } from '../../../../build/index.ts';
import { FakeBrowser, FakeWorker } from '../../../tests/fake-browser.ts';
import { Pwa } from '../index.ts';

const MANIFEST = {
  version: 1,
  build: 'b1',
  builtAt: '2026-12-15T00:00:00.000Z',
  base: '/',
  shell: '/_shell.html',
  cdn: false,
  pages: [
    {
      path: '/',
      route: 'Home',
      html: '/index.html',
      data: [],
      hash: '',
      indexable: true,
    },
  ],
};

const fakeCaches = () => {
  const stores = new Map<string, Map<string, string>>();
  return {
    stores,
    open: async (name: string) => {
      const store = stores.get(name) ?? new Map<string, string>();
      stores.set(name, store);
      return {
        put: async (url: string, response: Response) =>
          void store.set(url, await response.text()),
      };
    },
    match: async (url: string) => {
      for (const store of stores.values()) {
        const body = store.get(url);
        if (body !== undefined) return new Response(body);
      }
      return undefined;
    },
    delete: async (name: string) => stores.delete(name),
  };
};

const page = (worker: FakeWorker | null) => {
  const browser = new FakeBrowser();
  browser.install();
  const store = fakeCaches();
  vi.stubGlobal('caches', store);
  Object.assign(browser.container, {
    getRegistration: vi.fn(async () =>
      worker === null ? undefined : { active: worker },
    ),
  });
  return { browser, store };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Pwa pages', () => {
  it('reads the Pages manifest from the network, and keeps a copy for offline', async () => {
    const { store } = page(null);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(MANIFEST))),
    );
    expect((await Pwa.pages()).pages[0]?.route).toBe('Home');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new TypeError('offline'))),
    );
    expect((await Pwa.pages()).build).toBe('b1');
    expect([...store.stores.keys()]).toEqual([PAGES_CACHE]);
  });

  it('fails when neither the network nor the cache has it', async () => {
    page(null);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('gone', { status: 404 })),
    );
    await expect(Pwa.pages()).rejects.toThrow(/no Pages manifest/);
  });

  it('asks the Service Worker to keep, list and drop pages', async () => {
    const worker = new FakeWorker();
    page(worker);
    worker.reply = commandReply.cached(['/'], ['/nowhere']);
    expect(await Pwa.cachePages(['/', '/nowhere'])).toEqual({
      cached: ['/'],
      failed: ['/nowhere'],
    });
    expect(worker.received[0]).toMatchObject({
      type: 'kabuki:pages:cache',
      paths: ['/', '/nowhere'],
    });
    worker.reply = commandReply.kept(['/']);
    expect(await Pwa.cachedPages()).toEqual(['/']);
    worker.reply = commandReply.done();
    await Pwa.dropPages('all');
    expect(worker.received[2]).toMatchObject({
      type: 'kabuki:pages:drop',
      paths: 'all',
    });
    worker.reply = commandReply.failed('boom');
    await expect(Pwa.dropPages(['/'])).rejects.toThrow(/boom/);
  });

  it('keeps nothing without a Service Worker', async () => {
    const { store } = page(null);
    store.stores.set(PAGES_CACHE, new Map());
    expect(await Pwa.cachePages(['/'])).toEqual({ cached: [], failed: ['/'] });
    expect(await Pwa.cachedPages()).toEqual([]);
    await Pwa.dropPages('all');
    expect(store.stores.has(PAGES_CACHE)).toBe(false);
  });
});
