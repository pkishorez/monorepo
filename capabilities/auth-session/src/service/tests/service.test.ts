import type { Platform } from '@kestack/web-platform/capabilities';
import { Cause, Effect, Exit, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import type { AuthSessionPlugin } from '../../plugin/index.ts';
import { AuthSessionWeb } from '../../web/page/index.ts';
import { bridge } from '../bridge.ts';
import { AuthSession, AuthSessionError } from '../index.ts';

const callback = 'app.test://signed-in?code=abc';
const ios: Platform = { shell: 'ios', os: 'ios' };

/** A raw plugin whose `open` answers with `answer`, like native code would. */
const fakePlugin = (answer: () => Promise<{ url: string }>) =>
  ({
    support: async () => ({ available: true }),
    open: answer,
  }) as AuthSessionPlugin;

const rejectWith = (code: unknown) =>
  fakePlugin(() => Promise.reject(Object.assign(new Error('no'), { code })));

const provide = (plugin: AuthSessionPlugin, on: Platform) =>
  Effect.provide(Layer.succeed(AuthSession, bridge(plugin, on)));

const run = <A, E>(
  plugin: AuthSessionPlugin,
  effect: Effect.Effect<A, E, AuthSession>,
  on: Platform = ios,
) => Effect.runPromise(effect.pipe(provide(plugin, on)));

const support = Effect.flatMap(AuthSession, (auth) => auth.support);

/** Opens the sheet, which the test expects to be there. */
const open = Effect.gen(function* () {
  const here = yield* support;
  if (here._tag !== 'Sheet') return yield* Effect.die('no sheet');
  return yield* here.open('https://auth.test/start', 'app.test');
});

describe('AuthSession', () => {
  it('is a Sheet in each shell, by its own system sheet', async () => {
    const plugin = fakePlugin(async () => ({ url: callback }));
    for (const [on, via] of [
      [ios, 'ASWebAuthenticationSession'],
      [{ shell: 'android', os: 'android' }, 'CustomTab'],
      [{ shell: 'desktop', os: 'linux' }, 'SystemBrowser'],
    ] as const)
      expect(await run(plugin, support, on)).toMatchObject({
        _tag: 'Sheet',
        via,
      });
  });

  it('opens the sheet and succeeds with the URL it ended on, passing the plugin the url and scheme', async () => {
    const seen: Array<unknown> = [];
    const plugin: AuthSessionPlugin = {
      support: async () => ({ available: true }),
      open: async (request) => {
        seen.push(request);
        return { url: callback };
      },
    };
    expect(await run(plugin, open)).toBe(callback);
    expect(seen).toEqual([
      { url: 'https://auth.test/start', scheme: 'app.test' },
    ]);
  });

  it('maps rejection codes to reasons', async () => {
    for (const [code, reason] of [
      ['Cancelled', 'Cancelled'],
      ['Failed', 'Failed'],
      ['UNIMPLEMENTED', 'Failed'],
      [undefined, 'Failed'],
    ] as const) {
      const error = await run(rejectWith(code), Effect.flip(open));
      expect(error).toBeInstanceOf(AuthSessionError);
      expect(error).toMatchObject({ _tag: 'AuthSessionError', reason });
    }
  });

  it('dies when a sheet it offered refuses as unsupported: a broken build', async () => {
    const exit = await Effect.runPromiseExit(
      open.pipe(provide(rejectWith('Unsupported'), ios)),
    );
    expect(Exit.isFailure(exit) && Cause.hasDies(exit.cause)).toBe(true);
  });

  it('is Unavailable in a browser, and in an app without the plugin', async () => {
    const web: Platform = { shell: 'web', os: 'macos' };
    expect(await run(new AuthSessionWeb(), support, web)).toEqual({
      _tag: 'Unavailable',
      reason: 'Browser',
      platform: web,
    });
    expect(await run(new AuthSessionWeb(), support, ios)).toEqual({
      _tag: 'Unavailable',
      reason: 'AppLacksPlugin',
      platform: ios,
    });
    const broken = {
      support: () => Promise.reject(new Error('gone')),
    } as unknown as AuthSessionPlugin;
    expect(await run(broken, support)).toMatchObject({
      _tag: 'Unavailable',
      reason: 'AppLacksPlugin',
    });
  });

  it('as a SignInSheet: available only with a sheet', async () => {
    const sheet = (plugin: AuthSessionPlugin, on: Platform) =>
      Effect.runPromise(
        AuthSession.signInSheet('app.test').pipe(
          Effect.flatMap((made) => made.available),
          provide(plugin, on),
        ),
      );
    expect(
      await sheet(
        fakePlugin(async () => ({ url: '' })),
        ios,
      ),
    ).toBe(true);
    expect(
      await sheet(new AuthSessionWeb(), { shell: 'web', os: 'linux' }),
    ).toBe(false);
  });
});
