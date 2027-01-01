import { Effect } from 'effect';
import type { VideoSize } from '../contract/index.js';
import { makeAnimationStep } from './animations.js';
import { attempt } from './attempt.js';

export const FRAMES_A_SECOND = 60;

const SIZES = {
  phone: { width: 390, height: 844, scale: 3, isPhone: true },
  desktop: { width: 1440, height: 900, scale: 2, isPhone: false },
} satisfies Record<VideoSize, unknown>;

const ONLY_THE_APP = `
  [data-outside-app]:not([data-slot='devtools-pointer'], [data-slot='devtools-curtain']) { display: none !important; }
  [data-slot='devtools-pointer'], [data-slot='devtools-pointer'] > * { will-change: transform, opacity; }
  * { caret-color: transparent !important; }
`;

const MOST_PICTURES_A_FRAME = 6;

const BEFORE_IT_HOLDS_STILL = 300;

const millisOf = (frame: number) =>
  Math.round(((frame + 1) * 1_000) / FRAMES_A_SECOND) -
  Math.round((frame * 1_000) / FRAMES_A_SECOND);

export const openCamera = ({
  program,
  url,
  size,
}: {
  readonly program: string;
  readonly url: string;
  readonly size: VideoSize;
}) =>
  Effect.gen(function* () {
    const { width, height, scale, isPhone } = SIZES[size];
    const browser = yield* Effect.acquireRelease(
      attempt(async () =>
        (await import('playwright-core')).chromium.launch({
          executablePath: program,
          headless: true,
        }),
      ),
      (one) => Effect.promise(() => one.close().catch(() => undefined)),
    );
    const page = yield* attempt(() =>
      browser.newPage({
        viewport: { width, height },
        deviceScaleFactor: scale,
        hasTouch: isPhone,
        isMobile: isPhone,
      }),
    );
    yield* attempt(async () => {
      await page.clock.install();
      await page.goto(url, { waitUntil: 'commit' });
    });

    const holdStill = attempt(async () => {
      await page.addStyleTag({ content: ONLY_THE_APP });
      const now = await page.evaluate(() => Date.now());
      await page.clock.pauseAt(now + BEFORE_IT_HOLDS_STILL);
      const step = await page.evaluateHandle(makeAnimationStep);
      const devtools = await page.context().newCDPSession(page);
      const photograph = async () => {
        const { data } = await devtools.send('Page.captureScreenshot', {
          format: 'jpeg',
          quality: 97,
          clip: { x: 0, y: 0, width, height, scale },
        });
        return data;
      };
      const photographWhole = async () => {
        let last = await photograph();
        for (let taken = 1; taken < MOST_PICTURES_A_FRAME; taken++) {
          const next = await photograph();
          if (next === last) break;
          last = next;
        }
        return Buffer.from(last, 'base64');
      };
      let frame = 0;
      return attempt(async () => {
        const millis = millisOf(frame++);
        await page.clock.runFor(millis);
        await step.evaluate((moves, by) => moves(by), millis);
        return photographWhole();
      });
    });
    return { holdStill };
  });
