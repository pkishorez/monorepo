import { mkdir } from 'node:fs/promises';
import { createServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { stripVTControlCharacters } from 'node:util';
import { Effect, Queue, Stream } from 'effect';
import type { BrowserContext, BrowserType, Page } from 'playwright-core';
import { BROWSER_SIZE } from '../../../rpc/workbench/contract/index.js';
import type { BrowserKind } from '../../../rpc/workbench/contract/index.js';
import { PlaywrightFailed } from '../contract/index.js';
import type { OpenAsked, OpenPage, PageAt } from '../contract/index.js';
import { handOn } from './act.js';
import { linesOf } from './lines.js';
import { runApart } from './run.js';

const LOOPBACK = '127.0.0.1';
const LONGEST_RUN = '1 minute';
const LEFT_TO_CODE_MS = 1_000;
const PHONE_SIZE = { width: 390, height: 844 };

const failed = (cause: unknown) =>
  new PlaywrightFailed({
    message: stripVTControlCharacters(
      cause instanceof Error ? cause.message : String(cause),
    ).trim(),
  });

const attempt = <A>(work: () => Promise<A>) =>
  Effect.tryPromise({ try: work, catch: failed });

const freePort = attempt(
  () =>
    new Promise<number>((resolve, reject) => {
      const probe = createServer();
      probe.once('error', reject);
      probe.listen(0, LOOPBACK, () => {
        const { port } = probe.address() as AddressInfo;
        probe.close(() => resolve(port));
      });
    }),
);

interface Engine {
  readonly engine: PageAt['engine'];
  readonly hasWheel: boolean;
  readonly options: (port: number) => Promise<LaunchOptions>;
}

type LaunchOptions = NonNullable<
  Parameters<BrowserType['launchPersistentContext']>[1]
>;

const ENGINES: Readonly<Record<BrowserKind, Engine>> = {
  Chrome: {
    engine: 'chromium',
    hasWheel: true,
    options: async (port) => ({
      args: [
        `--remote-debugging-port=${port}`,
        `--remote-allow-origins=http://${LOOPBACK}:${port}`,
        '--disable-extensions',
        '--disable-background-networking',
        '--disable-default-apps',
        '--disable-sync',
      ],
    }),
  },
  Safari: {
    engine: 'webkit',
    hasWheel: false,
    options: async () => (await import('playwright-core')).devices['iPhone 15'],
  },
};

const launch = ({ kind, program, profile }: OpenAsked, port: number) =>
  Effect.acquireRelease(
    attempt(async () => {
      await mkdir(profile, { recursive: true });
      const { engine, options } = ENGINES[kind];
      const playwright = await import('playwright-core');
      return playwright[engine].launchPersistentContext(profile, {
        ...(await options(port)),
        executablePath: program,
        headless: true,
        viewport: BROWSER_SIZE[kind],
        handleSIGHUP: false,
        handleSIGINT: false,
        handleSIGTERM: false,
      });
    }),
    (context) => Effect.promise(() => context.close().catch(() => undefined)),
  );

const reachable = (context: BrowserContext, kind: BrowserKind) =>
  attempt(async (): Promise<PageAt> => {
    const browser = context.browser();
    if (browser === null) throw new Error(`${kind} closed as it opened.`);
    const { endpoint } = await browser.bind(`DevTools ${kind}`, {
      host: LOOPBACK,
      port: 0,
    });
    return { engine: ENGINES[kind].engine, endpoint };
  });

const dismissUnanswered = (context: BrowserContext) =>
  context.on('dialog', (dialog) => {
    setTimeout(() => {
      const isLeaving = dialog.type() === 'beforeunload';
      (isLeaving ? dialog.accept() : dialog.dismiss()).catch(() => undefined);
    }, LEFT_TO_CODE_MS);
  });

const newest = (context: BrowserContext) => context.pages().at(-1);

const pageIn = (context: BrowserContext) =>
  Effect.suspend(() => {
    const page = newest(context);
    return page === undefined
      ? Effect.fail(failed('It has no page open.'))
      : Effect.succeed(page);
  });

const newestPages = (context: BrowserContext) =>
  Stream.callback<Page>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const offer = () => {
          const page = newest(context);
          if (page !== undefined) Queue.offerUnsafe(queue, page);
        };
        const watch = (page: Page) => {
          page.on('close', offer);
          offer();
        };
        context.pages().forEach((page) => page.on('close', offer));
        context.on('page', watch);
        offer();
        return () => {
          context.off('page', watch);
          context.pages().forEach((page) => page.off('close', offer));
        };
      }),
      (stop) => Effect.sync(stop),
    ),
  ).pipe(Stream.changesWith((before, after) => before === after));

const picturesOf = (kind: BrowserKind) => (page: Page) =>
  Stream.callback<Uint8Array>(
    (queue) =>
      Effect.acquireRelease(
        Effect.promise(() =>
          page.screencast.start({
            onFrame: ({ data }) => Queue.offerUnsafe(queue, data),
            quality: 85,
            size: BROWSER_SIZE[kind],
          }),
        ),
        (cast) => Effect.promise(() => cast.dispose().catch(() => undefined)),
      ),
    { bufferSize: 1, strategy: 'sliding' },
  ).pipe(Stream.catchCause(() => Stream.never));

const addressesOf = (page: Page) =>
  Stream.callback<string>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const offer = () => Queue.offerUnsafe(queue, page.url());
        page.on('framenavigated', offer);
        offer();
        return offer;
      }),
      (offer) => Effect.sync(() => page.off('framenavigated', offer)),
    ),
  );

const photograph = (page: Page) => page.screenshot({ type: 'png' });

const REDRAWN = `new Promise((done) =>
  requestAnimationFrame(() => requestAnimationFrame(() => done(null))))`;

const backToSize = (page: Page, kind: BrowserKind) =>
  page.setViewportSize(BROWSER_SIZE[kind]);

const photographAsPhone = async (page: Page) => {
  await page.setViewportSize(PHONE_SIZE);
  try {
    await page.evaluate(REDRAWN);
    return await photograph(page);
  } finally {
    await backToSize(page, 'Chrome');
  }
};

const inspectorOf = (page: Page, host: string) =>
  attempt(async () => {
    const session = await page.context().newCDPSession(page);
    const { targetInfo } = await session.send('Target.getTargetInfo');
    await session.detach();
    return `http://${host}/devtools/inspector.html?ws=${host}/devtools/page/${targetInfo.targetId}`;
  });

export const openPage = (asked: OpenAsked) =>
  Effect.gen(function* () {
    const { kind } = asked;
    const port = yield* freePort;
    const context = yield* launch(asked, port);
    const ended = Effect.callback<void>((resume) => {
      const done = () => resume(Effect.void);
      context.once('close', done);
      return Effect.sync(() => context.off('close', done));
    });
    dismissUnanswered(context);
    const lines = yield* linesOf(context);
    const page = yield* pageIn(context);
    yield* attempt(() => page.goto(asked.url, { waitUntil: 'commit' }));
    const current = pageIn(context);
    const at = yield* reachable(context, kind);
    const act = handOn(ENGINES[kind]);
    return {
      ended,
      lines,
      addresses: Stream.switchMap(newestPages(context), addressesOf).pipe(
        Stream.changes,
      ),
      pictures: Stream.switchMap(newestPages(context), picturesOf(kind)),
      act: (acts) =>
        Effect.flatMap(current, (now) =>
          Effect.promise(() => act(now, acts)),
        ).pipe(Effect.ignore),
      screenshot: ({ isPhone }) =>
        Effect.flatMap(current, (now) =>
          attempt(() =>
            (isPhone && kind === 'Chrome' ? photographAsPhone : photograph)(
              now,
            ),
          ),
        ),
      at,
      run: (code) =>
        runApart({
          playwright: import.meta.resolve('playwright-core'),
          at,
          code,
        }).pipe(
          Effect.timeoutOrElse({
            duration: LONGEST_RUN,
            orElse: () =>
              Effect.fail(failed(`It ran for longer than ${LONGEST_RUN}.`)),
          }),
          Effect.ensuring(
            Effect.flatMap(current, (now) =>
              attempt(() => backToSize(now, kind)),
            ).pipe(Effect.ignore),
          ),
        ),
      inspector:
        kind === 'Chrome'
          ? Effect.flatMap(current, (now) =>
              inspectorOf(now, `${LOOPBACK}:${port}`),
            )
          : Effect.fail(failed(`${kind} has no view of its own to open.`)),
    } satisfies OpenPage;
  });
