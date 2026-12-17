import { Effect, Stream } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import type { Local } from '@kestack/plugin-local-pages';
import type { Versions } from '../contract/index.ts';
import { onPhone } from '../real/index.ts';

vi.mock('@kestack/kabuki/react/pwa', () => ({ usePwa: () => undefined }));

afterEach(() => vi.unstubAllGlobals());

const CONNECT = 'https://connect.kishore.test';

const PACE = {
  firstCheckAfter: 0,
  checkEvery: '1 minute',
  installWithin: '1 second',
} as const;

it('reads the Hub the phone runs and the one the deploy serves, installs it and moves into it, and shows only what it is told', async () => {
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
  const result = await Effect.gen(function* () {
    const versions: Versions['Service'] = yield* onPhone(CONNECT, local, PACE);
    const running = yield* versions.running;
    const live = yield* versions.live;
    const installed = yield* versions.install;
    yield* versions.hidden;
    yield* versions.useHub;
    yield* versions.show(
      Stream.make({ running, live, update: 'UpdateReady' as const }),
    );
    const [shown] = yield* versions.seen.pipe(
      Stream.take(1),
      Stream.runCollect,
    );
    return { running, live, installed, shown };
  }).pipe(Effect.scoped, Effect.runPromise);
  expect(result.running.id).toBe('a1a1a1a1a1');
  expect(result.live?.id).toBe('b2b2b2b2b2');
  expect(result.installed.id).toBe('b2b2b2b2b2');
  expect(result.shown?.update).toBe('UpdateReady');
  expect(installs).toEqual([`${CONNECT}/connect/hub-bundle.json`]);
  expect(used).toEqual(['connect']);
});
