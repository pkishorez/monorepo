import { randomUUID } from 'node:crypto';
import { Context, Effect, Layer, Pool, RcMap, Stream } from 'effect';
import type { Scope } from 'effect';
import type {
  Browser,
  BrowserContextOptions,
  CDPSession,
} from 'playwright-core';
import {
  DEVTOOLS_BUTTON,
  KabukiSession,
  askingFor,
  dialSessions,
  remote,
} from '@kestack/devtools-kabuki/devtools';

import { hiddenTabName } from '../../../../rpc/contract/index.js';
import { ShotsRefused, type ShotSize } from '../contract/index.js';
import { collectCode, isServed } from './code.js';
import { settled } from './settled.js';
import { TabLost } from './tab.js';
import type { Tab, Tabs } from './tab.js';

interface Screen {
  readonly width: number;
  readonly height: number;
  readonly scale: number;
  readonly phone: boolean;
}

const SCREENS: Readonly<Record<ShotSize, Screen>> = {
  mobile: { width: 390, height: 844, scale: 2, phone: true },
  desktop: { width: 1440, height: 900, scale: 1, phone: false },
};

const UNCAPPED = ['--disable-gpu-vsync', '--disable-frame-rate-limit'];

const CONNECTS_WITHIN = '30 seconds';
const ANSWERS_WITHIN = '3 seconds';

const KEPT_FOR = '5 minutes';
const MOST_TABS = 16;
const MOST_BROWSERS = 64;
const TABS_A_BROWSER = 3;

const STILL = `
  [${DEVTOOLS_BUTTON}] { display: none !important }
  *, *::before, *::after {
    caret-color: transparent !important;
    animation-duration: 0s !important;
    animation-delay: 0s !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0s !important;
    transition-delay: 0s !important;
  }
`;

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
  new TabLost({ message: `The page closed: ${String(cause)}` });

const contextOf = ({
  width,
  height,
  scale,
  phone,
}: Screen): BrowserContextOptions => ({
  viewport: { width, height },
  deviceScaleFactor: scale,
  isMobile: phone,
  hasTouch: phone,
  colorScheme: 'dark',
  reducedMotion: 'reduce',
});

interface Asked {
  readonly url: string;
  readonly name: string;
  readonly screen: Screen;
  readonly code: Map<string, string>;
}

const pageOf = (browser: Browser, { url, name, screen, code }: Asked) =>
  Effect.gen(function* () {
    const context = yield* Effect.acquireRelease(
      Effect.tryPromise({
        try: () => browser.newContext(contextOf(screen)),
        catch: closed,
      }),
      (context) => Effect.promise(() => context.close()),
    );
    return yield* Effect.tryPromise({
      try: async () => {
        await context.addInitScript((css) => {
          const still = new CSSStyleSheet();
          still.replaceSync(css);
          document.adoptedStyleSheets.push(still);
        }, STILL);
        collectCode(context, code);
        const page = await context.newPage();
        const protocol = await context.newCDPSession(page);
        const { width, height, scale, phone } = screen;
        await protocol.send('Emulation.setDeviceMetricsOverride', {
          width,
          height,
          screenWidth: width,
          screenHeight: height,
          deviceScaleFactor: scale,
          mobile: phone,
        });
        return { page, protocol };
      },
      catch: closed,
    }).pipe(
      Effect.tap(({ page }) =>
        Effect.tryPromise({
          try: () => page.goto(askingFor(url, name), { waitUntil: 'commit' }),
          catch: () =>
            new ShotsRefused({ message: `Nothing answers at ${url}` }),
        }),
      ),
    );
  });

const onLost = Effect.mapError(
  (cause: unknown) => new TabLost({ message: String(cause) }),
);

const asked = <A>(ask: () => Promise<A>) =>
  onLost(Effect.tryPromise({ try: ask, catch: (cause) => cause }));

const captured = async (protocol: CDPSession) => {
  const { data } = await protocol.send('Page.captureScreenshot', {
    format: 'png',
    optimizeForSpeed: true,
  });
  return Buffer.from(data, 'base64');
};

type OpenTab = Omit<Tab, 'drop'>;

interface Kept {
  readonly codeCache: ReadonlyMap<string, string>;
  readonly pools: RcMap.RcMap<
    string,
    Pool.Pool<OpenTab, ShotsRefused | TabLost>
  >;
}

export interface App {
  readonly url: string;
  readonly scale: number | undefined;
}

export const keepTabs = (
  devtools: string,
): Effect.Effect<
  (app: App) => Effect.Effect<Tabs, never, Scope.Scope>,
  never,
  Scope.Scope
> =>
  Effect.gen(function* () {
    const browsers = yield* Pool.makeWithTTL({
      acquire: launched,
      min: 0,
      max: MOST_BROWSERS,
      concurrency: TABS_A_BROWSER,
      timeToLive: KEPT_FOR,
    });

    const opened = (url: string, screen: Screen, code: Map<string, string>) =>
      Effect.gen(function* () {
        const sessions = yield* dialSessions(devtools);
        const browser = yield* Pool.get(browsers);
        if (!browser.isConnected()) {
          yield* Pool.invalidate(browsers, browser);
          return yield* new TabLost({ message: 'The browser closed.' });
        }
        const name = hiddenTabName(randomUUID().slice(0, 8));
        const { protocol } = yield* pageOf(browser, {
          url,
          name,
          screen,
          code,
        });
        yield* sessions.watch().pipe(
          Stream.filter((live) => live.some((one) => one.name === name)),
          Stream.runHead,
          Effect.timeout(CONNECTS_WITHIN),
          Effect.mapError(
            () =>
              new ShotsRefused({
                message: `${url} did not connect to DevTools. It must be a Kabuki app in fake mode that connects to DevTools.`,
              }),
          ),
        );
        const session = Context.get(
          yield* Layer.build(remote(devtools, name)),
          KabukiSession,
        );
        const tab: OpenTab = {
          stories: onLost(session.stories()),
          play: (id) =>
            session
              .play({ id })
              .pipe(
                Effect.catchTag('RpcClientError', (cause) =>
                  onLost(Effect.fail(cause)),
                ),
              ),
          settled: asked(() => settled(protocol)),
          picture: asked(() => captured(protocol)),
        };
        return tab;
      });

    const apps = yield* RcMap.make({
      lookup: (url: string) =>
        Effect.gen(function* () {
          const codeCache = new Map<string, string>();
          const pools = yield* RcMap.make({
            lookup: (screen: string) =>
              Pool.makeWithTTL({
                acquire: opened(url, JSON.parse(screen) as Screen, codeCache),
                min: 0,
                max: MOST_TABS,
                timeToLive: KEPT_FOR,
              }),
            idleTimeToLive: KEPT_FOR,
          });
          return { codeCache, pools };
        }),
      idleTimeToLive: KEPT_FOR,
    });

    const dropOutdated = (url: string) =>
      RcMap.get(apps, url).pipe(
        Effect.flatMap(({ codeCache }) => isServed(codeCache)),
        Effect.scoped,
        Effect.flatMap((current) =>
          current ? Effect.void : RcMap.invalidate(apps, url),
        ),
      );

    const tabsOf = ({ url, scale }: App, { pools }: Kept): Tabs => ({
      open: (size) =>
        Effect.gen(function* () {
          const screen = SCREENS[size];
          const tabs = yield* RcMap.get(
            pools,
            JSON.stringify({ ...screen, scale: scale ?? screen.scale }),
          );
          const answering = Effect.gen(function* () {
            const tab = yield* Pool.get(tabs);
            const drop = Pool.invalidate(tabs, tab);
            yield* tab.stories.pipe(
              Effect.timeout(ANSWERS_WITHIN),
              Effect.tapError(() => drop),
            );
            return { ...tab, drop } satisfies Tab;
          });
          return yield* answering.pipe(
            Effect.retry({
              times: MOST_TABS,
              while: (error) => error._tag !== 'ShotsRefused',
            }),
            Effect.catchTag(['TabLost', 'TimeoutError'], () =>
              Effect.fail(
                new ShotsRefused({ message: `${url} stopped answering.` }),
              ),
            ),
          );
        }),
    });

    return (app) =>
      dropOutdated(app.url).pipe(
        Effect.andThen(RcMap.get(apps, app.url)),
        Effect.map((kept) => tabsOf(app, kept)),
      );
  });
