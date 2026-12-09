import { Effect, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import type { AuthSessionPlugin } from '../../plugin/index.ts';
import { AuthSessionWeb } from '../../web/page/index.ts';
import { bridge } from '../bridge.ts';
import { AuthSession, AuthSessionError } from '../index.ts';

const callback = 'app.test://signed-in?code=abc';

/** A raw plugin whose `open` answers with `answer`, like native code would. */
const fakePlugin = (answer: () => Promise<{ url: string }>) =>
  ({
    support: async () => ({ available: true }),
    open: answer,
  }) as AuthSessionPlugin;

const rejectWith = (code: unknown) =>
  fakePlugin(() => Promise.reject(Object.assign(new Error('no'), { code })));

const run = <A, E>(
  plugin: AuthSessionPlugin,
  effect: Effect.Effect<A, E, AuthSession>,
) =>
  Effect.runPromise(
    effect.pipe(Effect.provide(Layer.succeed(AuthSession, bridge(plugin)))),
  );

const open = Effect.gen(function* () {
  const auth = yield* AuthSession;
  return yield* auth.open('https://auth.test/start', 'app.test');
});

const support = Effect.gen(function* () {
  return yield* (yield* AuthSession).support;
});

describe('AuthSession', () => {
  it('succeeds with the callback URL', async () => {
    const plugin = fakePlugin(async () => ({ url: callback }));
    expect(await run(plugin, open)).toBe(callback);
  });

  it('passes the url and scheme to the plugin', async () => {
    const seen: Array<unknown> = [];
    const plugin: AuthSessionPlugin = {
      support: async () => ({ available: true }),
      open: async (request) => {
        seen.push(request);
        return { url: callback };
      },
    };
    await run(plugin, open);
    expect(seen).toEqual([
      { url: 'https://auth.test/start', scheme: 'app.test' },
    ]);
  });

  it('maps rejection codes to reasons', async () => {
    for (const [code, reason] of [
      ['Cancelled', 'Cancelled'],
      ['Unsupported', 'Unsupported'],
      ['Failed', 'Failed'],
      ['UNIMPLEMENTED', 'Failed'],
      [undefined, 'Failed'],
    ] as const) {
      const error = await run(rejectWith(code), Effect.flip(open));
      expect(error).toBeInstanceOf(AuthSessionError);
      expect(error).toMatchObject({ _tag: 'AuthSessionError', reason });
    }
  });

  it('reports support, and no support when the plugin throws', async () => {
    expect(
      await run(
        fakePlugin(async () => ({ url: '' })),
        support,
      ),
    ).toEqual({ available: true });
    const broken = {
      support: () => Promise.reject(new Error('gone')),
    } as unknown as AuthSessionPlugin;
    expect(await run(broken, support)).toEqual({ available: false });
  });

  it('over the web plugin: unavailable, and open fails Unsupported', async () => {
    const web = new AuthSessionWeb();
    expect(await run(web, support)).toEqual({ available: false });
    expect(await run(web, Effect.flip(open))).toMatchObject({
      reason: 'Unsupported',
    });
  });
});
