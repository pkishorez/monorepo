import { randomUUID } from 'node:crypto';
import { Context, Effect, Layer, Stream } from 'effect';
import type { Scope } from 'effect';
import type { Browser, BrowserContextOptions } from 'playwright-core';
import {
  DEVTOOLS_BUTTON,
  KabukiSession,
  askingFor,
  dialSessions,
  remote,
} from '@kestack/devtools-kabuki/devtools';

import type { ShotSize } from '../../../rpc/shots/contract/index.js';
import { ShotsRefused } from '../contract/index.js';
import { TabLost } from './tab.js';
import type { Tabs } from './tab.js';

const CONTEXTS: Readonly<Record<ShotSize, BrowserContextOptions>> = {
  mobile: {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  },
  desktop: {
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  },
};

const UNCAPPED = ['--disable-gpu-vsync', '--disable-frame-rate-limit'];

const CONNECTS_WITHIN = '30 seconds';

const launched = Effect.acquireRelease(
  Effect.tryPromise({
    try: async () => {
      const { chromium } = await import('playwright-core');
      return chromium.launch({ args: UNCAPPED });
    },
    catch: (cause) =>
      new ShotsRefused({
        message: String(cause).includes("Executable doesn't exist")
          ? 'The browser that takes the pictures is not installed. Run: npx playwright-core install chromium-headless-shell'
          : `The browser did not start: ${String(cause)}`,
      }),
  }),
  (browser) => Effect.promise(() => browser.close()),
);

const closed = (cause: unknown) =>
  new ShotsRefused({ message: `The page closed: ${String(cause)}` });

const pageOf = (
  browser: Browser,
  app: string,
  name: string,
  size: ShotSize,
  scale: number | undefined,
) =>
  Effect.gen(function* () {
    const context = yield* Effect.acquireRelease(
      Effect.promise(() =>
        browser.newContext({
          ...CONTEXTS[size],
          ...(scale === undefined ? {} : { deviceScaleFactor: scale }),
          colorScheme: 'dark',
          reducedMotion: 'reduce',
        }),
      ),
      (context) => Effect.promise(() => context.close()),
    );
    const page = yield* Effect.tryPromise({
      try: () => context.newPage(),
      catch: closed,
    });
    yield* Effect.tryPromise({
      try: () => page.goto(askingFor(app, name)),
      catch: () => new ShotsRefused({ message: `Nothing answers at ${app}` }),
    });
    yield* Effect.tryPromise({
      try: () =>
        page.addStyleTag({
          content: `[${DEVTOOLS_BUTTON}] { display: none !important }`,
        }),
      catch: closed,
    });
    return page;
  });

const onLost = Effect.mapError(
  (cause: unknown) => new TabLost({ message: String(cause) }),
);

export const tabsOf = (options: {
  readonly devtools: string;
  readonly app: string;
  readonly scale: number | undefined;
}): Effect.Effect<Tabs, ShotsRefused, Scope.Scope> =>
  Effect.gen(function* () {
    const { devtools, app, scale } = options;
    const sessions = yield* dialSessions(devtools);
    yield* sessions.list().pipe(
      Effect.mapError(
        () =>
          new ShotsRefused({
            message: `No DevTools Server answers at ${devtools}. Start it with: devtools`,
          }),
      ),
    );
    const browser = yield* launched;
    const run = randomUUID().slice(0, 8);
    let opened = 0;

    return {
      open: (size) =>
        Effect.gen(function* () {
          const name = `shots-${run}-${++opened}`;
          const page = yield* pageOf(browser, app, name, size, scale);
          yield* sessions.watch().pipe(
            Stream.filter((live) => live.some((one) => one.name === name)),
            Stream.runHead,
            Effect.timeout(CONNECTS_WITHIN),
            Effect.mapError(
              () =>
                new ShotsRefused({
                  message: `${app} did not connect to DevTools. It must be a Kabuki app on its dev server, in fake mode.`,
                }),
            ),
          );
          const session = Context.get(
            yield* Layer.build(remote(devtools, name)),
            KabukiSession,
          );
          return {
            stories: onLost(session.stories()),
            play: (id) =>
              session
                .play({ id })
                .pipe(
                  Effect.catchTag('RpcClientError', (cause) =>
                    onLost(Effect.fail(cause)),
                  ),
                ),
            picture: onLost(
              Effect.tryPromise(async () => {
                await page.evaluate(
                  () =>
                    new Promise<void>((painted) =>
                      requestAnimationFrame(() =>
                        requestAnimationFrame(() => painted()),
                      ),
                    ),
                );
                return page.screenshot({ animations: 'disabled' });
              }),
            ),
          };
        }),
    };
  });
