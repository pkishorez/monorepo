import { Effect, Stream } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import type { Local } from '@kestack/plugin-local-pages';
import type { Versions } from '../contract/index.ts';
import { onPhone } from '../real/index.ts';

vi.mock('@kestack/web-platform/pwa', () => ({ usePwa: () => undefined }));

afterEach(() => vi.unstubAllGlobals());

const CONNECT = 'https://connect.kishore.test';

it('installs the Hub the deploy serves beside the one it runs, then moves into it once the app is in the background', async () => {
  const installs: Array<string> = [];
  const used: Array<string> = [];
  vi.stubGlobal('document', {
    visibilityState: 'hidden',
    addEventListener: () => {},
    removeEventListener: () => {},
  });
  vi.stubGlobal('fetch', async (url: string) => {
    expect(url).toBe(`${CONNECT}/connect/hub-bundle.json`);
    return Response.json({
      name: 'connect',
      version: 'b2b2b2b2b2',
      entry: 'index.html',
      files: [],
    });
  });
  const local = {
    _tag: 'Local',
    via: 'WKURLSchemeHandler',
    list: Effect.succeed([
      { name: 'connect', version: 'a1a1a1a1a1', installedAt: 1, url: '' },
    ]),
    install: (request) =>
      Effect.sync(() => {
        installs.push(request.manifestUrl);
        return {
          name: 'connect',
          version: 'b2b2b2b2b2',
          installedAt: 2,
          fresh: true,
        };
      }),
    remove: () => Effect.void,
    urlFor: () => Effect.succeed(''),
    useHub: (name) => Effect.sync(() => void used.push(name)),
    resetHub: Effect.void,
    shown: Effect.void,
  } satisfies Local;
  const seen = await Effect.gen(function* () {
    const versions: Versions['Service'] = yield* onPhone(CONNECT, local);
    const all = yield* versions.seen.pipe(
      Stream.takeUntil(({ update }) => update === 'Updating'),
      Stream.runCollect,
    );
    yield* Effect.promise(() =>
      vi.waitFor(() => expect(used).toEqual(['connect'])),
    );
    return all;
  }).pipe(Effect.scoped, Effect.runPromise);
  expect([...seen].map(({ update }) => update)).toContain('UpdateReady');
  expect(installs).toEqual([`${CONNECT}/connect/hub-bundle.json`]);
  expect([...seen][0]!.running.id).toBe('a1a1a1a1a1');
});
