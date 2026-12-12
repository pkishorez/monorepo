import { memoryFileStore } from '@kestack/opfs-files';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Download } from '../../../contract/index.ts';
import { fromBase64 } from '../../../shared/index.ts';
import { BackgroundDownloadWeb } from '../index.ts';
import { openStore, setOpfsStoreForTests } from '../store/index.ts';
import worker from '../background/index.ts';
import {
  eventually,
  FakeBackgroundFetch,
  fakeServiceWorker,
  FakeWorkerGlobal,
  installBrowser,
  settle,
  streamed,
} from './fakes.ts';

const request = (id: string) => ({
  id,
  url: `https://files.test/${id}`,
  title: `File ${id}`,
});

const record = (page: BackgroundDownloadWeb) => {
  const heard: Download[] = [];
  void page.addListener('change', (download: Download) => heard.push(download));
  return heard;
};

const state = async (page: BackgroundDownloadWeb, id: string) =>
  (await page.get({ id })).download?.state;

afterEach(() => {
  setOpfsStoreForTests(undefined);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('foreground fallback (no Background Fetch)', () => {
  const setup = () => {
    const browser = installBrowser();
    const body = streamed({
      'content-length': '10',
      'content-type': 'video/mp4',
    });
    const fetch = vi.fn(async () => body.response);
    vi.stubGlobal('fetch', fetch);
    return { ...browser, body, fetch, page: new BackgroundDownloadWeb() };
  };

  it('tries again after a dropped connection', async () => {
    installBrowser();
    let calls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        calls += 1;
        if (calls === 1) throw new TypeError('Failed to fetch');
        return new Response('second', { headers: { 'content-length': '6' } });
      }),
    );
    const page = new BackgroundDownloadWeb();
    await page.start(request('a'));
    await expect.poll(() => state(page, 'a')).toBe('done');
    expect(calls).toBe(2);
  });

  it('says it is not background', async () => {
    const { page } = setup();
    expect(await page.support()).toEqual({ background: false });
  });

  it('streams the file into the cache with progress, then marks it done', async () => {
    const { page, body, caches, fetch } = setup();
    const heard = record(page);
    const started = await page.start({
      ...request('a'),
      headers: { authorization: 'Bearer x' },
    });
    expect(started).toMatchObject({
      id: 'a',
      state: 'queued',
      received: 0,
      total: null,
    });
    expect(fetch).toHaveBeenCalledWith(
      'https://files.test/a',
      expect.objectContaining({ headers: { authorization: 'Bearer x' } }),
    );
    await eventually(async () => (await state(page, 'a')) === 'running');
    body.push('hello');
    body.push('world');
    body.end();
    await eventually(async () => (await state(page, 'a')) === 'done');
    expect((await page.get({ id: 'a' })).download).toEqual({
      ...request('a'),
      state: 'done',
      received: 10,
      total: 10,
      error: null,
    });
    expect(await caches.text('a')).toBe('helloworld');
    expect(heard.map((download) => download.state)).toEqual(
      expect.arrayContaining(['queued', 'running', 'done']),
    );
    const { url } = await page.src({ id: 'a' });
    expect(url).toMatch(/^blob:/);
  });

  it('reports total null when the server sends no Content-Length', async () => {
    installBrowser();
    const body = streamed({});
    vi.stubGlobal('fetch', async () => body.response);
    const page = new BackgroundDownloadWeb();
    await page.start(request('a'));
    await eventually(async () => (await state(page, 'a')) === 'running');
    expect((await page.get({ id: 'a' })).download?.total).toBeNull();
    body.push('abc');
    body.end();
    await eventually(async () => (await state(page, 'a')) === 'done');
    expect((await page.get({ id: 'a' })).download).toMatchObject({
      received: 3,
      total: 3,
    });
  });

  it('reads a finished file in chunks, as base64, and says where it ends', async () => {
    const { page, body } = setup();
    await page.start(request('a'));
    await expect(
      page.read({ id: 'a', offset: 0, length: 4 }),
    ).rejects.toMatchObject({ code: 'NotFound' });
    await eventually(async () => (await state(page, 'a')) === 'running');
    body.push('helloworld');
    body.end();
    await eventually(async () => (await state(page, 'a')) === 'done');
    const text = async (offset: number, length: number) => {
      const chunk = await page.read({ id: 'a', offset, length });
      return {
        text: new TextDecoder().decode(fromBase64(chunk.data)),
        eof: chunk.eof,
      };
    };
    expect(await text(0, 4)).toEqual({ text: 'hell', eof: false });
    expect(await text(4, 6)).toEqual({ text: 'oworld', eof: true });
    expect(await text(8, 100)).toEqual({ text: 'ld', eof: true });
    expect(await text(10, 4)).toEqual({ text: '', eof: true });
    await expect(
      page.read({ id: 'a', offset: -1, length: 4 }),
    ).rejects.toMatchObject({ code: 'Failed' });
    await expect(
      page.read({ id: 'missing', offset: 0, length: 4 }),
    ).rejects.toMatchObject({ code: 'NotFound' });
  });

  it('fails a download the server answers with an error status', async () => {
    installBrowser();
    vi.stubGlobal(
      'fetch',
      async () => new Response('no', { status: 403, statusText: 'Forbidden' }),
    );
    const page = new BackgroundDownloadWeb();
    await page.start(request('a'));
    await eventually(async () => (await state(page, 'a')) === 'failed');
    expect((await page.get({ id: 'a' })).download?.error).toBe(
      'HTTP 403 Forbidden',
    );
    await expect(page.src({ id: 'a' })).rejects.toMatchObject({
      code: 'NotFound',
    });
  });

  it('fails a download whose network drops', async () => {
    installBrowser();
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch');
    });
    const page = new BackgroundDownloadWeb();
    await page.start(request('a'));
    await eventually(async () => (await state(page, 'a')) === 'failed');
    expect((await page.get({ id: 'a' })).download?.error).toBe(
      'Failed to fetch',
    );
  });

  it('refuses a second start with the same id', async () => {
    const { page } = setup();
    await page.start(request('a'));
    await expect(page.start(request('a'))).rejects.toMatchObject({
      code: 'Exists',
    });
  });

  it('refuses a URL that is not absolute http(s)', async () => {
    const { page } = setup();
    await expect(
      page.start({ ...request('a'), url: '/relative' }),
    ).rejects.toMatchObject({ code: 'Failed' });
    expect((await page.list()).downloads).toEqual([]);
  });

  it('cancels a running download and keeps no file', async () => {
    const { page, body, caches } = setup();
    await page.start(request('a'));
    await eventually(async () => (await state(page, 'a')) === 'running');
    body.push('hel');
    await page.cancel({ id: 'a' });
    await settle();
    expect((await page.get({ id: 'a' })).download).toMatchObject({
      state: 'cancelled',
      error: null,
    });
    expect(await caches.text('a')).toBeUndefined();
  });

  it('leaves a finished download alone on cancel, and rejects an unknown id', async () => {
    const { page, body } = setup();
    await page.start(request('a'));
    body.push('x');
    body.end();
    await eventually(async () => (await state(page, 'a')) === 'done');
    await page.cancel({ id: 'a' });
    expect(await state(page, 'a')).toBe('done');
    await expect(page.cancel({ id: 'nope' })).rejects.toMatchObject({
      code: 'NotFound',
    });
  });

  it('removes a download and its file', async () => {
    const { page, body, caches } = setup();
    await page.start(request('a'));
    body.push('x');
    body.end();
    await eventually(async () => (await state(page, 'a')) === 'done');
    await page.remove({ id: 'a' });
    expect((await page.get({ id: 'a' })).download).toBeNull();
    expect(await caches.text('a')).toBeUndefined();
    await page.remove({ id: 'unknown' });
  });

  it('lists the newest download first', async () => {
    const { page } = setup();
    const other = openStore();
    for (const [id, createdAt] of [
      ['old', 1],
      ['new', 3],
      ['middle', 2],
    ] as const)
      await other.create({
        ...request(id),
        state: 'done',
        received: 0,
        total: null,
        error: null,
        headers: {},
        mode: 'foreground',
        createdAt,
      });
    other.close();
    const { downloads } = await page.list();
    expect(downloads.map((download) => download.id)).toEqual([
      'new',
      'middle',
      'old',
    ]);
  });

  it('hears what another tab changes', async () => {
    const { page } = setup();
    const heard = record(page);
    const other = openStore();
    await other.create({
      ...request('b'),
      state: 'running',
      received: 0,
      total: null,
      error: null,
      headers: {},
      mode: 'background',
      createdAt: 1,
    });
    await settle();
    expect(heard).toContainEqual(
      expect.objectContaining({ id: 'b', state: 'running' }),
    );
    other.close();
  });
});

describe('after a reload', () => {
  it('fails a foreground download whose page closed', async () => {
    installBrowser();
    vi.stubGlobal('fetch', () => new Promise(() => {}));
    const before = new BackgroundDownloadWeb();
    await before.start(request('a'));
    const after = new BackgroundDownloadWeb();
    const download = (await after.get({ id: 'a' })).download;
    expect(download?.state).toBe('failed');
    expect(download?.error).toMatch(/page closed/);
  });

  it('keeps a foreground download another tab still runs', async () => {
    installBrowser({ navigator: { locks: navigator.locks } });
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const store = openStore();
    await store.create({
      ...request('a'),
      state: 'running',
      received: 3,
      total: null,
      error: null,
      headers: {},
      mode: 'foreground',
      createdAt: 1,
    });
    const locked = new Promise<void>((resolve) => {
      void navigator.locks.request('kestack-background-download/a', () => {
        resolve();
        return held;
      });
    });
    await locked;
    const page = new BackgroundDownloadWeb();
    expect(await state(page, 'a')).toBe('running');
    release();
    store.close();
  });

  it('picks up a background download the browser still runs, and fails one it lost', async () => {
    installBrowser();
    const global = new FakeWorkerGlobal();
    worker.start(global as never);
    const fetches = new FakeBackgroundFetch(global);
    vi.stubGlobal('navigator', { serviceWorker: fakeServiceWorker(fetches) });
    const before = new BackgroundDownloadWeb();
    await before.start(request('a'));
    await before.start(request('b'));
    fetches.registrations.delete('b');

    const after = new BackgroundDownloadWeb();
    const heard = record(after);
    expect(await state(after, 'a')).toBe('running');
    expect((await after.get({ id: 'b' })).download).toMatchObject({
      state: 'failed',
      error: expect.stringMatching(/without reporting/),
    });
    fetches.registrations.get('a')!.progress(4);
    await settle();
    expect(heard).toContainEqual(
      expect.objectContaining({ id: 'a', received: 4 }),
    );
  });
});

describe('Background Fetch', () => {
  const setup = (options = { plugin: true }) => {
    const { caches } = installBrowser();
    const global = new FakeWorkerGlobal();
    if (options.plugin) worker.start(global as never);
    const fetches = new FakeBackgroundFetch(global);
    vi.stubGlobal('navigator', {
      serviceWorker: fakeServiceWorker(fetches, options),
    });
    vi.stubGlobal('fetch', vi.fn());
    return { caches, fetches, page: new BackgroundDownloadWeb() };
  };

  it('hands the download to the browser, and the worker finishes it', async () => {
    const { page, fetches, caches } = setup();
    expect(await page.support()).toEqual({ background: true });
    const heard = record(page);
    expect(
      await page.start({ ...request('a'), headers: { 'x-key': '1' } }),
    ).toMatchObject({ state: 'running' });
    expect(fetches.requests[0]?.headers.get('x-key')).toBe('1');
    await fetches.succeed(
      'a',
      new Response('done!', { headers: { 'content-length': '5' } }),
    );
    await settle();
    expect(await state(page, 'a')).toBe('done');
    expect(await caches.text('a')).toBe('done!');
    expect(heard.at(-1)).toMatchObject({ id: 'a', state: 'done', received: 5 });
  });

  it('falls back to the foreground when the worker lacks the plugin', async () => {
    const { page } = setup({ plugin: false });
    expect(await page.support()).toEqual({ background: false });
  });

  it('cancels through the browser', async () => {
    const { page, fetches } = setup();
    await page.start(request('a'));
    await page.cancel({ id: 'a' });
    expect(fetches.registrations.has('a')).toBe(false);
    expect(await state(page, 'a')).toBe('cancelled');
  });

  it('downloads in the page when the browser never answers a Background Fetch', async () => {
    const { page, fetches, caches } = setup();
    fetches.hang = true;
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response('late', { headers: { 'content-length': '4' } }),
      ),
    );
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      let settled = false;
      const started = page.start(request('a')).finally(() => (settled = true));
      for (let step = 0; step < 100 && !settled; step++) {
        await new Promise((resolve) =>
          queueMicrotask(() => resolve(undefined)),
        );
        await vi.advanceTimersByTimeAsync(500);
      }
      await started;
    } finally {
      vi.useRealTimers();
    }
    await expect.poll(() => state(page, 'a')).toBe('done');
    expect(await caches.text('a')).toBe('late');
  });

  it('downloads in the page when the browser refuses a Background Fetch', async () => {
    const { page, fetches, caches } = setup();
    fetches.refuse = new Error(
      'This origin does not have permission to start a fetch.',
    );
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response('in page', { headers: { 'content-length': '7' } }),
      ),
    );
    await page.start(request('a'));
    await expect.poll(() => state(page, 'a')).toBe('done');
    expect(await caches.text('a')).toBe('in page');
    await expect(page.start(request('a'))).rejects.toMatchObject({
      code: 'Exists',
    });
  });
});

describe('resumable OPFS downloads (pause & resume with Range + If-Range)', () => {
  it('pauses mid-stream, keeps partial OPFS bytes, and resumes with 206 Partial Content', async () => {
    installBrowser();
    const opfs = memoryFileStore(['kestack-downloads']);
    setOpfsStoreForTests(opfs);

    const firstBody = streamed({
      'content-length': '10',
      'content-type': 'video/mp4',
      etag: '"v1"',
    });
    const seenHeaders: Array<Record<string, string>> = [];
    let callCount = 0;

    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        callCount += 1;
        seenHeaders.push((init?.headers ?? {}) as Record<string, string>);
        if (callCount === 1) return firstBody.response;
        return new Response('world', {
          status: 206,
          headers: {
            'content-length': '5',
            'content-range': 'bytes 5-9/10',
            'content-type': 'video/mp4',
            etag: '"v1"',
          },
        });
      }),
    );

    const page = new BackgroundDownloadWeb();
    await page.start(request('clip'));
    await eventually(async () => (await state(page, 'clip')) === 'running');
    firstBody.push('hello');
    await settle();

    await page.pause({ id: 'clip' });
    await eventually(async () => (await state(page, 'clip')) === 'paused');
    await eventually(async () => (await opfs.size('clip.bin')) === 5);

    await page.resume({ id: 'clip' });
    await eventually(async () => (await state(page, 'clip')) === 'done');

    expect(seenHeaders[1]).toMatchObject({
      range: 'bytes=5-',
      'if-range': '"v1"',
    });
    const file = await opfs.openFile('clip.bin');
    expect(await file?.text()).toBe('helloworld');
    const { url } = await page.src({ id: 'clip' });
    expect(url).toMatch(/^blob:/);
  });
});
