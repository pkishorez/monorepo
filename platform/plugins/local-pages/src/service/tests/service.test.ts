import type { Platform } from '@kestack/web-platform/plugins';
import { Cause, Effect, Exit, Layer } from 'effect';
import { describe, expect, it } from 'vitest';
import type { LocalPagesPlugin, Support } from '../../contract/index.ts';
import { LocalPagesWeb } from '../browser/index.ts';
import { bridge } from '../bridge.ts';
import { LocalPages, LocalPagesError } from '../index.ts';

const ios: Platform = { shell: 'ios', os: 'ios' };
const android: Platform = { shell: 'android', os: 'android' };

const page = {
  name: 'todos',
  version: 'v1',
  installedAt: 1,
  url: 'kestack-page://todos.kestack-page.invalid/',
};

const fakePlugin = (
  overrides: Partial<LocalPagesPlugin> = {},
  support: Support = { available: true },
) => {
  const calls: Array<[string, unknown]> = [];
  const plugin: LocalPagesPlugin = {
    support: async () => support,
    install: async (request) => {
      calls.push(['install', request]);
      return { name: request.name, version: 'v1', installedAt: 1, fresh: true };
    },
    list: async () => ({ pages: [page] }),
    remove: async (options) => {
      calls.push(['remove', options]);
    },
    urlFor: async ({ name }) => ({
      url: `kestack-page://${name}.kestack-page.invalid/`,
    }),
    useHub: async (options) => {
      calls.push(['useHub', options]);
    },
    resetHub: async () => {
      calls.push(['resetHub', undefined]);
    },
    shown: async () => {
      calls.push(['shown', undefined]);
    },
    ...overrides,
  };
  return { plugin, calls };
};

const run = <A, E>(
  plugin: LocalPagesPlugin,
  effect: Effect.Effect<A, E, LocalPages>,
  on: Platform = ios,
) =>
  Effect.runPromise(
    effect.pipe(Effect.provide(Layer.succeed(LocalPages, bridge(plugin, on)))),
  );

const support = Effect.flatMap(LocalPages, (pages) => pages.support);

const local = Effect.flatMap(support, (here) =>
  here._tag === 'Local' ? Effect.succeed(here) : Effect.die(here.reason),
);

describe('LocalPages', () => {
  it('is Local in each app, by what serves the pages there', async () => {
    const { plugin } = fakePlugin();
    expect(await run(plugin, support, ios)).toMatchObject({
      _tag: 'Local',
      via: 'WKURLSchemeHandler',
    });
    expect(await run(plugin, support, android)).toMatchObject({
      _tag: 'Local',
      via: 'WebViewClient',
    });
  });

  it('passes each call to the plugin, and unwraps its answers', async () => {
    const { plugin, calls } = fakePlugin();
    const request = {
      name: 'todos',
      manifestUrl: 'https://door.test/connect/bundle.json',
      headers: { authorization: 'Bearer t' },
    };
    const answers = await run(
      plugin,
      Effect.gen(function* () {
        const pages = yield* local;
        return {
          installed: yield* pages.install(request),
          list: yield* pages.list,
          url: yield* pages.urlFor('todos'),
          removed: yield* pages.remove('todos'),
          hub: yield* pages.useHub('hub'),
          reset: yield* pages.resetHub,
          shown: yield* pages.shown,
        };
      }),
    );
    expect(answers).toEqual({
      installed: { name: 'todos', version: 'v1', installedAt: 1, fresh: true },
      list: [page],
      url: 'kestack-page://todos.kestack-page.invalid/',
      removed: undefined,
      hub: undefined,
      reset: undefined,
      shown: undefined,
    });
    expect(calls).toEqual([
      ['install', request],
      ['remove', { name: 'todos' }],
      ['useHub', { name: 'hub' }],
      ['resetHub', undefined],
      ['shown', undefined],
    ]);
  });

  it('takes the launch screen away, and asks nothing of an app too old to have one', async () => {
    const { plugin } = fakePlugin({
      shown: () =>
        Promise.reject(
          Object.assign(new Error('no'), { code: 'UNIMPLEMENTED' }),
        ),
    });
    expect(
      await run(
        plugin,
        Effect.flatMap(local, (pages) => pages.shown),
      ),
    ).toBeUndefined();
  });

  it('maps rejection codes to reasons', async () => {
    for (const [code, reason] of [
      ['Invalid', 'Invalid'],
      ['NotFound', 'NotFound'],
      ['Corrupt', 'Corrupt'],
      ['Failed', 'Failed'],
      ['UNIMPLEMENTED', 'Failed'],
      [undefined, 'Failed'],
    ] as const) {
      const { plugin } = fakePlugin({
        install: () => Promise.reject(Object.assign(new Error('no'), { code })),
      });
      const error = await run(
        plugin,
        Effect.flip(
          Effect.flatMap(local, (pages) =>
            pages.install({ name: 'todos', manifestUrl: 'https://x.test/' }),
          ),
        ),
      );
      expect(error).toBeInstanceOf(LocalPagesError);
      expect(error).toMatchObject({ reason, message: 'no' });
    }
  });

  it('dies when a plugin that said it serves pages refuses as unsupported', async () => {
    const { plugin } = fakePlugin({
      list: () =>
        Promise.reject(Object.assign(new Error('no'), { code: 'Unsupported' })),
    });
    const exit = await Effect.runPromiseExit(
      Effect.flatMap(local, (pages) => pages.list).pipe(
        Effect.provide(Layer.succeed(LocalPages, bridge(plugin, ios))),
      ),
    );
    expect(Exit.isFailure(exit) && Cause.hasDies(exit.cause)).toBe(true);
  });

  it('says why there are none', async () => {
    const web: Platform = { shell: 'web', os: 'macos' };
    const desktop: Platform = { shell: 'desktop', os: 'macos' };
    expect(await run(new LocalPagesWeb(), support, web)).toEqual({
      _tag: 'Unavailable',
      reason: 'Browser',
      platform: web,
    });
    expect(await run(fakePlugin().plugin, support, desktop)).toMatchObject({
      reason: 'DesktopApp',
    });
    expect(await run(new LocalPagesWeb(), support, ios)).toMatchObject({
      reason: 'AppLacksPlugin',
    });
    const broken = {
      support: () => Promise.reject(new Error('gone')),
    } as unknown as LocalPagesPlugin;
    expect(await run(broken, support, android)).toMatchObject({
      reason: 'AppLacksPlugin',
    });
    for (const missing of ['AppLacksSchemeHandler', 'AppBoundDomains'] as const)
      expect(
        await run(
          fakePlugin({}, { available: false, missing }).plugin,
          support,
          ios,
        ),
      ).toMatchObject({ _tag: 'Unavailable', reason: missing });
  });

  it('refuses every call in a browser', async () => {
    const web = new LocalPagesWeb();
    await expect(web.list()).rejects.toMatchObject({ code: 'Unsupported' });
    await expect(web.useHub()).rejects.toMatchObject({ code: 'Unsupported' });
  });
});
