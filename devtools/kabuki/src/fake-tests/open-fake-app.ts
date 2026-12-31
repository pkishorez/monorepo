import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import type { Page } from 'playwright-core';
import { build, preview } from 'vite';
import { ANSWER, FLOW } from '../fake-app/address.ts';
import type { Answer } from '../fake-app/address.ts';

const SIZES = {
  phone: { width: 390, height: 844 },
  desktop: { width: 1280, height: 800 },
} as const;

const nameOf = ({ flow, size = 'desktop' }: FlowAsked) =>
  `${flow} ${size}`.replaceAll('/', ' ');

const NO_ANSWER: Answer = { problem: 'The page never answered' };

const answerOf = (page: Page): Promise<Answer> =>
  page
    .locator(`#${ANSWER}`)
    .textContent()
    .then(
      (said) => JSON.parse(said!) as Answer,
      () => NO_ANSWER,
    );

export const openFakeApp = async (folder: string) => {
  const outDir = join(folder, 'dist', 'flows');
  const pictures = join(outDir, 'pictures');
  const quiet = {
    root: folder,
    logLevel: 'warn',
    build: { outDir },
  } as const;
  await build(quiet);
  await mkdir(pictures, { recursive: true });
  const site = await preview({
    ...quiet,
    preview: { host: '127.0.0.1', port: 0, strictPort: false },
  });
  const browser = await chromium.launch({ channel: 'chrome' });

  const play = async (asked: FlowAsked): Promise<Played> => {
    const url = new URL(site.resolvedUrls!.local[0]!);
    url.searchParams.set(FLOW, asked.flow);
    const page = await browser.newPage({
      viewport: SIZES[asked.size ?? 'desktop'],
      hasTouch: asked.size === 'phone',
      reducedMotion: 'reduce',
    });
    const errors: Array<string> = [];
    page.on('pageerror', ({ message }) => errors.push(message));
    try {
      await page.goto(url.href);
      const { problem } = await answerOf(page);
      await writeFile(
        join(pictures, `${nameOf(asked)}.png`),
        await page.screenshot({ animations: 'disabled' }),
      );
      return { problem, errors };
    } finally {
      await page.close();
    }
  };

  const opensByItself = async (): Promise<string | null> => {
    const page = await browser.newPage({ viewport: SIZES.desktop });
    await page.goto(site.resolvedUrls!.local[0]!);
    const isDrawn = await page
      .locator('#root')
      .getByText(/\S/)
      .first()
      .waitFor({ timeout: 10_000 })
      .then(
        () => true,
        () => false,
      );
    await page.close();
    return isDrawn ? null : 'Opened with no Flow, the app draws nothing';
  };

  return {
    play,
    opensByItself,
    close: async () => {
      await browser.close();
      await site.close();
    },
  };
};

export type Size = keyof typeof SIZES;

export interface FlowAsked {
  readonly flow: string;
  readonly size?: Size;
}

export interface Played extends Answer {
  readonly errors: ReadonlyArray<string>;
}
