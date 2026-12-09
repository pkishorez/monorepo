import { Effect, Fiber, Layer, Option, Stream } from 'effect';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import type { BackgroundSyncPlugin, Job } from '../../plugin/index.ts';
import { BackgroundSyncWeb } from '../../web/page/index.ts';
import { BackgroundSync, SyncError } from '../index.ts';
import { make } from '../service.ts';
import { supportOf } from '../support.ts';

const url = (id: string) => `https://api.test/${id}`;

/** The real web plugin over fakes, with a count of live listeners. */
const webPlugin = () => {
  const plugin = new BackgroundSyncWeb({
    indexedDB: new IDBFactory(),
    fetch: async () => new Response('ok', { status: 200 }),
    watch: () => undefined,
    registration: async () => undefined,
  });
  const listening = () =>
    (plugin as unknown as { listeners: Record<string, Array<unknown>> })
      .listeners['change']?.length ?? 0;
  return { plugin: plugin as unknown as BackgroundSyncPlugin, listening };
};

const run = <A, E>(
  plugin: BackgroundSyncPlugin,
  effect: Effect.Effect<A, E, BackgroundSync>,
) =>
  Effect.runPromise(
    effect.pipe(Effect.provide(Layer.effect(BackgroundSync, make(plugin)))),
  );

describe('BackgroundSync', () => {
  it('enqueues, lists, gets and removes', async () => {
    const { plugin } = webPlugin();
    const result = await run(
      plugin,
      Effect.gen(function* () {
        const sync = yield* BackgroundSync;
        const job = yield* sync.enqueue({ id: 'a', url: url('a') });
        const found = yield* sync.get('a');
        const missing = yield* sync.get('nope');
        const all = yield* sync.list;
        yield* sync.remove('a');
        const after = yield* sync.list;
        return {
          job,
          found,
          missing,
          all,
          after,
          support: yield* sync.support,
        };
      }),
    );
    expect(result.job).toMatchObject({
      id: 'a',
      state: 'pending',
      method: 'POST',
    });
    expect(Option.isSome(result.found)).toBe(true);
    expect(Option.isNone(result.missing)).toBe(true);
    expect(result.all).toHaveLength(1);
    expect(result.after).toHaveLength(0);
    expect(result.support).toEqual({
      _tag: 'WhileOpen',
      reason: 'BrowserLacksBackgroundSync',
    });
  });

  it('names how jobs are sent in the background, or why they are not', () => {
    expect(supportOf(true, { shell: 'ios', os: 'ios' })).toEqual({
      _tag: 'Background',
      via: 'URLSession',
    });
    expect(supportOf(true, { shell: 'android', os: 'android' })).toEqual({
      _tag: 'Background',
      via: 'WorkManager',
    });
    expect(supportOf(true, { shell: 'web', os: 'windows' })).toEqual({
      _tag: 'Background',
      via: 'BackgroundSync',
    });
    expect(supportOf(false, { shell: 'desktop', os: 'macos' })).toEqual({
      _tag: 'WhileOpen',
      reason: 'DesktopApp',
    });
    expect(supportOf(false, { shell: 'android', os: 'android' })).toEqual({
      _tag: 'WhileOpen',
      reason: 'AppLacksPlugin',
    });
  });

  it('fails a taken id with SyncError Exists', async () => {
    const { plugin } = webPlugin();
    const error = await run(
      plugin,
      Effect.gen(function* () {
        const sync = yield* BackgroundSync;
        yield* sync.enqueue({ id: 'a', url: url('a') });
        return yield* Effect.flip(sync.enqueue({ id: 'a', url: url('a') }));
      }),
    );
    expect(error).toBeInstanceOf(SyncError);
    expect(error).toMatchObject({ _tag: 'SyncError', reason: 'Exists' });
  });

  it('maps native rejection codes to reasons', async () => {
    const reject = (code: string) =>
      ({
        support: async () => ({ background: true }),
        enqueue: () => Promise.reject(Object.assign(new Error(code), { code })),
      }) as unknown as BackgroundSyncPlugin;
    for (const [code, reason] of [
      ['Exists', 'Exists'],
      ['NotFound', 'NotFound'],
      ['UNAVAILABLE', 'Failed'],
    ]) {
      const error = await run(
        reject(code!),
        Effect.gen(function* () {
          const sync = yield* BackgroundSync;
          return yield* Effect.flip(sync.enqueue({ id: 'a', url: url('a') }));
        }),
      );
      expect(error.reason).toBe(reason);
    }
  });

  it('streams changes and stops listening when the stream ends', async () => {
    const { plugin, listening } = webPlugin();
    const states = await run(
      plugin,
      Effect.gen(function* () {
        const sync = yield* BackgroundSync;
        const fiber = yield* sync.changes.pipe(
          Stream.take(3),
          Stream.runCollect,
          Effect.forkChild,
        );
        yield* Effect.promise(() => expect.poll(listening).toBe(1));
        yield* sync.enqueue({ id: 'a', url: url('a') });
        return yield* Fiber.join(fiber);
      }),
    );
    expect(states.map((job: Job) => job.state)).toEqual([
      'pending',
      'sending',
      'sent',
    ]);
    expect(listening()).toBe(0);
  });
});
