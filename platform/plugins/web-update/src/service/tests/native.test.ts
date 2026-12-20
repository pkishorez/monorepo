import { Effect, Fiber, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type {
  NativeChecked,
  NativeStatus,
  WebUpdatePlugin,
} from '../../contract/index.ts';
import { webUpdateOverNative } from '../native.ts';
import { Checked, UpdateStatus } from '../updates.ts';

const fakeNative = (answer: NativeChecked) => {
  const listeners = new Set<(status: NativeStatus) => void>();
  const plugin: WebUpdatePlugin = {
    current: () =>
      Promise.resolve({
        id: 'b1',
        builtAt: '2026-12-20T10:00:00.000Z',
        downloadedAt: null,
        files: [
          { path: '/assets/app.js', bytes: 300 },
          { path: '/_shell.html', bytes: 20 },
        ],
      }),
    check: () => Promise.resolve(answer),
    switchToNew: () => Promise.reject(new Error('No new version is ready.')),
    status: () => Promise.resolve({ state: 'Idle' }),
    addListener: (_event, listener) => {
      listeners.add(listener);
      return Promise.resolve({
        remove: () => {
          listeners.delete(listener);
          return Promise.resolve();
        },
      });
    },
  };
  const say = (status: NativeStatus) => {
    for (const listener of listeners) listener(status);
  };
  return { plugin, say, listeners };
};

describe('WebUpdate over the native plugin', () => {
  it('reads the running version and adds up its size', async () => {
    const { plugin } = fakeNative({ state: 'Latest' });
    const current = await Effect.runPromise(
      webUpdateOverNative(plugin).current,
    );
    expect(current.bytes).toBe(320);
  });

  it('answers NeedsNewerApp when the app refuses a version that needs newer plugins', async () => {
    const { plugin } = fakeNative({ state: 'NeedsNewerApp', version: 'b2' });
    expect(await Effect.runPromise(webUpdateOverNative(plugin).check)).toEqual(
      Checked.NeedsNewerApp({ version: 'b2' }),
    );
  });

  it('keeps the app’s own words when it cannot switch', async () => {
    const { plugin } = fakeNative({ state: 'Latest' });
    const failed = await Effect.runPromise(
      Effect.flip(webUpdateOverNative(plugin).switchToNew),
    );
    expect(failed.why).toBe('No new version is ready.');
  });

  it('streams the status now, then each change, and stops listening when done', async () => {
    const { plugin, say, listeners } = fakeNative({ state: 'Latest' });
    const seen = await Effect.runPromise(
      Effect.gen(function* () {
        const taking = yield* Effect.forkChild(
          Stream.runCollect(Stream.take(webUpdateOverNative(plugin).status, 3)),
        );
        yield* Effect.sleep('5 millis');
        say({ state: 'Downloading', version: 'b2', done: 1, total: 2 });
        say({ state: 'Downloaded', version: 'b2' });
        return yield* Fiber.join(taking);
      }),
    );
    expect(seen).toEqual([
      UpdateStatus.Idle(),
      UpdateStatus.Downloading({ version: 'b2', done: 1, total: 2 }),
      UpdateStatus.Downloaded({ version: 'b2' }),
    ]);
    expect(listeners.size).toBe(0);
  });
});
