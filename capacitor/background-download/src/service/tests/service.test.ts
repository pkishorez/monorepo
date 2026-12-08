import { Effect, Exit, Fiber, Option, Stream } from 'effect';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BackgroundDownloadPlugin, Download } from '../../plugin/index.ts';
import { PluginError } from '../../plugin/index.ts';
import { eventually, installBrowser, streamed } from '../../web/tests/fakes.ts';
import { bridge } from '../bridge.ts';
import { BackgroundDownload, DownloadError } from '../index.ts';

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

/** A raw plugin that remembers its listeners, like Capacitor's proxy. */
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
    cancel: async ({ id }) => {
      if (id !== 'a')
        throw new PluginError('NotFound', `No download with id "${id}".`);
    },
    remove: async () => {},
    src: async () => Promise.reject(new Error('native said no')),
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
      background: true,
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

describe('BackgroundDownload.layer in a browser', () => {
  it('runs the web implementation through the service', async () => {
    installBrowser();
    const body = streamed({ 'content-length': '4' });
    vi.stubGlobal('fetch', async () => body.response);
    const program = Effect.gen(function* () {
      const downloads = yield* BackgroundDownload;
      expect(yield* downloads.support).toEqual({ background: false });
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
});
