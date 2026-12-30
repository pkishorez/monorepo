import { randomUUID } from 'node:crypto';
import { Effect, Queue, Stream } from 'effect';
import type { BrowserContext, Page } from 'playwright-core';
import { BROWSER_SIZE } from '../../../rpc/workbench/contract/index.js';
import type { BrowserKind } from '../../../rpc/workbench/contract/index.js';
import type { OpenAsked, OpenPage, PageAt } from '../contract/index.js';
import { handOn } from './act.js';
import { attempt, failed } from './attempt.js';
import type { Kind } from './kinds/kind.js';
import { KINDS } from './kinds/kinds.js';
import { linesOf } from './lines.js';
import { runApart } from './run.js';
import { makeWindows } from './windows.js';

const LONGEST_RUN = '1 minute';
const LEFT_TO_CODE_MS = 1_000;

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

const photographAt = async (
  page: Page,
  size: NonNullable<Kind['phoneSize']>,
  kind: BrowserKind,
) => {
  await page.setViewportSize(size);
  try {
    await page.evaluate(REDRAWN);
    return await photograph(page);
  } finally {
    await backToSize(page, kind);
  }
};

const openPage = (
  openWindow: Effect.Success<typeof makeWindows>,
  { url, ...asked }: OpenAsked,
) =>
  Effect.gen(function* () {
    const { kind } = asked;
    const { engine, hasWheel, phoneSize, inspector } = KINDS[kind];
    const { context, port, endpoint } = yield* openWindow(asked);
    const window = `http://${randomUUID()}.invalid/`;
    yield* attempt(() =>
      context.addCookies([{ name: 'window', value: 'this', url: window }]),
    );
    const at: PageAt = { engine, endpoint, window };
    const ended = Effect.callback<void>((resume) => {
      const done = () => resume(Effect.void);
      context.once('close', done);
      return Effect.sync(() => context.off('close', done));
    });
    dismissUnanswered(context);
    const lines = yield* linesOf(context);
    const page = yield* pageIn(context);
    yield* attempt(() => page.goto(url, { waitUntil: 'commit' }));
    const current = pageIn(context);
    const act = handOn({ hasWheel });
    const pictures = yield* Stream.share(
      Stream.switchMap(newestPages(context), picturesOf(kind)),
      {
        capacity: 1,
        strategy: 'sliding',
        replay: 1,
        idleTimeToLive: '1 second',
      },
    );
    return {
      ended,
      lines,
      addresses: Stream.switchMap(newestPages(context), addressesOf).pipe(
        Stream.changes,
      ),
      pictures,
      act: (acts) =>
        Effect.flatMap(current, (now) =>
          Effect.promise(() => act(now, acts)),
        ).pipe(Effect.ignore),
      screenshot: ({ isPhone }) =>
        Effect.flatMap(current, (now) =>
          attempt(() =>
            isPhone && phoneSize !== null
              ? photographAt(now, phoneSize, kind)
              : photograph(now),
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
        inspector === null
          ? Effect.fail(failed(`${kind} has no view of its own to open.`))
          : Effect.flatMap(current, (now) =>
              attempt(() => inspector(now, port)),
            ),
    } satisfies OpenPage;
  });

export const makeOpen = Effect.map(
  makeWindows,
  (openWindow) => (asked: OpenAsked) => openPage(openWindow, asked),
);
