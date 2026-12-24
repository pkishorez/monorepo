import { Effect, Fiber, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type {
  DownloadsPlugin,
  NativeDownload,
  NativeList,
} from '../../contract/index.ts';
import type { Download } from '../downloads.ts';
import { downloadsOver } from '../over-plugin.ts';

const film: NativeDownload = {
  id: 'film',
  url: 'https://files.test/film.mp4',
  title: 'film',
  state: 'Downloading',
  done: 0,
  total: null,
  why: null,
};

const fake = () => {
  const listeners = new Set<(list: NativeList) => void>();
  const started: Array<unknown> = [];
  let now: NativeList = { downloads: [] };
  const plugin: DownloadsPlugin = {
    start: async (options) => void started.push(options),
    pause: async ({ id }) => {
      throw Object.assign(new Error(`No ${id}`), { code: 'NotFound' });
    },
    resume: async () => undefined,
    remove: async () => undefined,
    list: async () => now,
    url: async () => ({ url: 'data:text/plain,hello' }),
    addListener: async (_event, listener) => {
      listeners.add(listener);
      return { remove: async () => void listeners.delete(listener) };
    },
  };
  const tell = (...downloads: Array<NativeDownload>) => {
    now = { downloads };
    for (const listener of listeners) listener(now);
  };
  return { plugin, listeners, started, tell };
};

describe('downloadsOver', () => {
  it('gives the list at once, and the whole list again at each change', async () => {
    const { plugin, listeners, tell } = fake();
    const downloads = downloadsOver(plugin, { _tag: 'Background' });
    const heard: Array<ReadonlyArray<Download>> = [];
    const fiber = Effect.runFork(
      Stream.runForEach(downloads.list, (list) =>
        Effect.sync(() => void heard.push(list)),
      ),
    );
    await expect.poll(() => heard).toEqual([[]]);
    tell({ ...film, done: 5, total: 10 });
    await expect
      .poll(() => heard.at(-1)?.[0]?.status)
      .toEqual({ _tag: 'Downloading', done: 5, total: 10 });
    tell({ ...film, state: 'Done', done: 10, total: 10 });
    await expect
      .poll(() => heard.at(-1)?.[0]?.status)
      .toEqual({ _tag: 'Done', size: 10 });
    tell({ ...film, state: 'Failed', why: 'HTTP 404' });
    await expect
      .poll(() => heard.at(-1)?.[0]?.status)
      .toEqual({ _tag: 'Failed', why: 'HTTP 404' });
    await Effect.runPromise(Fiber.interrupt(fiber));
    expect(listeners.size).toBe(0);
  });

  it('fills in what start leaves out', async () => {
    const { plugin, started } = fake();
    const downloads = downloadsOver(plugin, { _tag: 'Background' });
    await Effect.runPromise(downloads.start({ id: 'film', url: film.url }));
    expect(started).toEqual([
      { id: 'film', url: film.url, title: 'film', sha256: null },
    ]);
  });

  it('keeps why the app refused', async () => {
    const downloads = downloadsOver(fake().plugin, { _tag: 'Background' });
    const error = await Effect.runPromise(Effect.flip(downloads.pause('film')));
    expect(error).toMatchObject({ reason: 'NotFound', why: 'No film' });
  });

  it('reads the bytes of a file', async () => {
    const downloads = downloadsOver(fake().plugin, { _tag: 'Background' });
    const bytes = await Effect.runPromise(downloads.read('film'));
    expect(new TextDecoder().decode(bytes)).toBe('hello');
  });
});
