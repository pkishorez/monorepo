import type { Platform } from '@kestack/web-platform/plugins';
import { Effect, Exit, Fiber, Option, Schema, Stream } from 'effect';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  BackgroundDownloadPlugin,
  Download,
} from '../../contract/index.ts';
import { PluginError } from '../../contract/index.ts';
import { toBase64 } from '../../shared/index.ts';
import {
  eventually,
  installBrowser,
  streamed,
} from '../browser/tests/fakes.ts';
import { bridge, CHUNK } from '../bridge.ts';
import { LiveStatus } from '@kestack/plugin-live-status';
import {
  BackgroundDownload,
  DownloadError,
  DownloadSupport,
  mirrorDownloadsToLiveStatus,
} from '../index.ts';
import { supportOf } from '../support.ts';

const download = (id: string, extra: Partial<Download> = {}): Download => ({
  id,
  url: `https://files.test/${id}`,
  title: id,
  state: 'running',
  received: 0,
  total: null,
  error: null,
  ...extra,
});

const fakePlugin = () => {
  const listeners = new Set<(download: Download) => void>();
  const plugin: BackgroundDownloadPlugin = {
    support: async () => ({ background: true }),
    start: async (request) =>
      request.id === 'taken'
        ? Promise.reject(Object.assign(new Error('exists'), { code: 'Exists' }))
        : ({ ...download(request.id), extra: 'dropped' } as Download),
    get: async ({ id }) => ({ download: id === 'a' ? download('a') : null }),
    list: async () => ({ downloads: [download('a'), download('b')] }),
    pause: async ({ id }) => {
      if (id !== 'a')
        throw new PluginError('NotFound', `No download with id "${id}".`);
    },
    resume: async ({ id }) => {
      if (id !== 'a')
        throw new PluginError('NotFound', `No download with id "${id}".`);
      return download(id, { state: 'queued' });
    },
    cancel: async ({ id }) => {
      if (id !== 'a')
        throw new PluginError('NotFound', `No download with id "${id}".`);
    },
    remove: async () => {},
    src: async () => Promise.reject(new Error('native said no')),
    read: async () => Promise.reject(new Error('native said no')),
    addListener: async (_event, listener) => {
      listeners.add(listener);
      return { remove: async () => void listeners.delete(listener) };
    },
  };
  return {
    plugin,
    listeners,
    emit: (d: Download) => listeners.forEach((l) => l(d)),
  };
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('bridge', () => {
  it('maps calls to Effects with exactly the Download fields', async () => {
    const service = bridge(fakePlugin().plugin);
    expect(
      await Effect.runPromise(
        service.start({ id: 'x', url: 'https://f', title: 'x' }),
      ),
    ).toEqual(download('x'));
    expect(await Effect.runPromise(service.get('a'))).toEqual(
      Option.some(download('a')),
    );
    expect(await Effect.runPromise(service.get('zzz'))).toEqual(Option.none());
    expect((await Effect.runPromise(service.list)).map((d) => d.id)).toEqual([
      'a',
      'b',
    ]);
    expect(await Effect.runPromise(service.support)).toEqual({
      _tag: 'Background',
      via: 'BackgroundFetch',
    });
  });

  it('turns rejections into DownloadError with the reason', async () => {
    const service = bridge(fakePlugin().plugin);
    const exists = await Effect.runPromise(
      Effect.flip(service.start({ id: 'taken', url: 'https://f', title: '' })),
    );
    expect(exists).toBeInstanceOf(DownloadError);
    expect(exists).toMatchObject({
      _tag: 'DownloadError',
      reason: 'Exists',
      message: 'exists',
    });
    expect(
      await Effect.runPromise(Effect.flip(service.cancel('b'))),
    ).toMatchObject({ reason: 'NotFound' });
    expect(
      await Effect.runPromise(Effect.flip(service.src('a'))),
    ).toMatchObject({ reason: 'Failed', message: 'native said no' });
  });

  it('reads a piece of a finished download as bytes, so a page copies it without holding it all', async () => {
    const file = new Uint8Array(10).map((_, at) => at);
    const service = bridge({
      ...fakePlugin().plugin,
      read: async ({ offset, length }) => {
        const end = Math.min(offset + length, file.length);
        return {
          data: toBase64(file.subarray(offset, end)),
          eof: end >= file.length,
        };
      },
    });
    const first = await Effect.runPromise(service.read('a', 0, 6));
    expect([...first.bytes]).toEqual([0, 1, 2, 3, 4, 5]);
    expect(first.eof).toBe(false);
    const last = await Effect.runPromise(service.read('a', 6, 6));
    expect([...last.bytes]).toEqual([6, 7, 8, 9]);
    expect(last.eof).toBe(true);
  });

  it('reads the file into a blob URL when the plugin has no URL the page can load', async () => {
    const file = new Uint8Array(CHUNK * 2 + 3).map((_, at) => at % 251);
    const reads: Array<{ offset: number; length: number }> = [];
    const plugin: BackgroundDownloadPlugin = {
      ...fakePlugin().plugin,
      src: async () => ({ url: null, type: 'video/mp4' }),
      read: async ({ offset, length }) => {
        reads.push({ offset, length });
        const end = Math.min(offset + length, file.length);
        return {
          data: toBase64(file.subarray(offset, end)),
          eof: end >= file.length,
        };
      },
    };
    const made: Blob[] = [];
    const create = vi
      .spyOn(URL, 'createObjectURL')
      .mockImplementation((blob) => `blob:test/${made.push(blob as Blob)}`);
    const revoke = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => {});
    const service = bridge(plugin);

    expect(await Effect.runPromise(service.src('a'))).toBe('blob:test/1');
    expect(reads).toEqual([
      { offset: 0, length: CHUNK },
      { offset: CHUNK, length: CHUNK },
      { offset: CHUNK * 2, length: CHUNK },
    ]);
    expect(made[0]!.type).toBe('video/mp4');
    expect(new Uint8Array(await made[0]!.arrayBuffer())).toEqual(file);

    expect(await Effect.runPromise(service.src('a'))).toBe('blob:test/2');
    expect(revoke).toHaveBeenCalledWith('blob:test/1');
    await Effect.runPromise(service.remove('a'));
    expect(revoke).toHaveBeenCalledWith('blob:test/2');
    expect(create).toHaveBeenCalledTimes(2);
  });

  it('hands out the plugin URL as it is, and reads nothing', async () => {
    const read = vi.fn(async () => ({ data: '', eof: true }));
    const service = bridge({
      ...fakePlugin().plugin,
      src: async () => ({ url: 'https://app.test/_capacitor_file_/a' }),
      read,
    });
    expect(await Effect.runPromise(service.src('a'))).toBe(
      'https://app.test/_capacitor_file_/a',
    );
    expect(read).not.toHaveBeenCalled();
  });

  it('fails src with the reason read fails with', async () => {
    const service = bridge({
      ...fakePlugin().plugin,
      src: async () => ({ url: null }),
      read: async () => Promise.reject(new PluginError('NotFound', 'gone')),
    });
    expect(
      await Effect.runPromise(Effect.flip(service.src('a'))),
    ).toMatchObject({ reason: 'NotFound', message: 'gone' });
  });

  it('streams listener events, and removes the listener when the stream ends', async () => {
    const fake = fakePlugin();
    const service = bridge(fake.plugin);
    const fiber = Effect.runFork(
      Stream.runCollect(Stream.take(service.changes, 2)),
    );
    await eventually(() => fake.listeners.size === 1);
    fake.emit(download('a', { received: 1 }));
    fake.emit(download('a', { received: 2 }));
    const collected = await Effect.runPromise(Fiber.join(fiber));
    expect(collected.map((d) => d.received)).toEqual([1, 2]);
    expect(fake.listeners.size).toBe(0);
  });

  it('removes the listener when the stream is interrupted', async () => {
    const fake = fakePlugin();
    const fiber = Effect.runFork(Stream.runDrain(bridge(fake.plugin).changes));
    await eventually(() => fake.listeners.size === 1);
    const exit = await Effect.runPromise(
      Fiber.interrupt(fiber).pipe(Effect.andThen(Fiber.await(fiber))),
    );
    expect(Exit.isFailure(exit)).toBe(true);
    expect(fake.listeners.size).toBe(0);
  });
});

describe('DownloadSupport', () => {
  it('names how a download goes on in the background, or why it does not', () => {
    const on = (shell: Platform['shell'], os: Platform['os']) => ({
      shell,
      os,
    });
    expect(supportOf(true, on('ios', 'ios'))).toEqual({
      _tag: 'Background',
      via: 'URLSession',
    });
    expect(supportOf(true, on('android', 'android'))).toEqual({
      _tag: 'Background',
      via: 'DownloadManager',
    });
    expect(supportOf(true, on('desktop', 'macos'))).toEqual({
      _tag: 'Background',
      via: 'DesktopApp',
    });
    expect(supportOf(false, on('desktop', 'windows'))).toEqual({
      _tag: 'WhileOpen',
      reason: 'AppQuitsOnClose',
    });
    expect(supportOf(false, on('ios', 'ios'))).toEqual({
      _tag: 'WhileOpen',
      reason: 'AppLacksPlugin',
    });
    expect(
      Schema.is(DownloadSupport)(supportOf(false, on('web', 'macos'))),
    ).toBe(true);
  });
});

describe('BackgroundDownload.layer in a browser', () => {
  it('runs the web implementation through the service', async () => {
    installBrowser();
    const body = streamed({ 'content-length': '4' });
    vi.stubGlobal('fetch', async () => body.response);
    const program = Effect.gen(function* () {
      const downloads = yield* BackgroundDownload;
      expect(yield* downloads.support).toEqual({
        _tag: 'WhileOpen',
        reason: 'BrowserLacksBackgroundFetch',
      });
      const seen = yield* Effect.forkChild(
        Stream.runCollect(
          downloads.changes.pipe(Stream.takeUntil((d) => d.state === 'done')),
        ),
      );
      yield* Effect.sleep('10 millis');
      yield* downloads.start({
        id: 'e2e',
        url: 'https://files.test/e2e',
        title: 'E2E',
      });
      const again = yield* Effect.flip(
        downloads.start({
          id: 'e2e',
          url: 'https://files.test/e2e',
          title: 'E2E',
        }),
      );
      expect(again.reason).toBe('Exists');
      body.push('data');
      body.end();
      const states = (yield* Fiber.join(seen)).map((d) => d.state);
      expect(states.at(-1)).toBe('done');
      expect(yield* downloads.src('e2e')).toMatch(/^blob:/);
      yield* downloads.cancel('e2e');
      expect(Option.getOrThrow(yield* downloads.get('e2e')).state).toBe('done');
      expect((yield* Effect.flip(downloads.cancel('missing'))).reason).toBe(
        'NotFound',
      );
      yield* downloads.remove('e2e');
      expect(yield* downloads.list).toEqual([]);
    });
    await Effect.runPromise(
      program.pipe(Effect.provide(BackgroundDownload.layer)),
    );
  });

  it('mirrors downloads into LiveStatus with grouping and completion', async () => {
    installBrowser();
    const body = streamed({ 'content-length': '4' });
    vi.stubGlobal('fetch', async () => body.response);
    const program = Effect.gen(function* () {
      const downloads = yield* BackgroundDownload;
      const status = yield* LiveStatus;
      const mirror = yield* Effect.forkChild(
        mirrorDownloadsToLiveStatus({ group: 'downloads', dismissAfterMs: 0 }),
      );
      yield* Effect.sleep('10 millis');
      yield* downloads.start({
        id: 'film',
        url: 'https://files.test/film',
        title: 'Film',
      });
      yield* Effect.promise(() =>
        eventually(async () => {
          const list = await Effect.runPromise(status.list);
          return list.some(
            (e) => e.id === 'download:film' && e.state === 'active',
          );
        }),
      );
      body.push('data');
      body.end();
      yield* Effect.promise(() =>
        eventually(async () => {
          const list = await Effect.runPromise(status.list);
          return list.every((e) => e.id !== 'download:film');
        }),
      );
      yield* Fiber.interrupt(mirror);
    });
    await Effect.runPromise(
      program.pipe(
        Effect.provide(BackgroundDownload.layer),
        Effect.provide(LiveStatus.layer),
      ),
    );
  });
});
