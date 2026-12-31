import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import type { Page } from 'playwright-core';
import { build, preview } from 'vite';
import { ANSWER, FLOW, MOVE, SCENE } from '../fake-app/address.ts';
import type { Answer } from '../fake-app/address.ts';
import { Scene } from '@kestack/kabuki/fake';
import type { FakeWorld } from '@kestack/kabuki/fake';

const SIZES = {
  phone: { width: 390, height: 844 },
  desktop: { width: 1280, height: 800 },
} as const;

const nameOf = ({ size = 'desktop', ...asked }: Asked) =>
  [
    ...('flow' in asked
      ? [asked.flow]
      : [asked.scene, ...(asked.move === undefined ? [] : [asked.move])]),
    size,
  ]
    .join(' ')
    .replaceAll('/', ' ');

const NO_ANSWER: Answer = { problem: 'The page never answered', moves: [] };

const answerOf = (page: Page): Promise<Answer> =>
  page
    .locator(`#${ANSWER}`)
    .textContent()
    .then(
      (said) => JSON.parse(said!) as Answer,
      () => NO_ANSWER,
    );

export const openFakeApp = async (
  folder: string,
  plays: 'flows' | 'scenes',
) => {
  const outDir = join(folder, 'dist', plays);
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

  const play = async (asked: Asked): Promise<Played> => {
    const url = new URL(site.resolvedUrls!.local[0]!);
    if ('flow' in asked) url.searchParams.set(FLOW, asked.flow);
    else {
      url.searchParams.set(SCENE, asked.scene);
      if (asked.move !== undefined) url.searchParams.set(MOVE, asked.move);
    }
    const page = await browser.newPage({
      viewport: SIZES[asked.size ?? 'desktop'],
      hasTouch: asked.size === 'phone',
      reducedMotion: 'reduce',
    });
    const errors: Array<string> = [];
    page.on('pageerror', ({ message }) => errors.push(message));
    try {
      await page.goto(url.href);
      const { problem, moves } = await answerOf(page);
      await writeFile(
        join(pictures, `${nameOf(asked)}.png`),
        await page.screenshot({ animations: 'disabled' }),
      );
      return { problem, moves, errors };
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
    return isDrawn ? null : 'Opened with no Scene, the app draws nothing';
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

const AT_ONCE = 6;

const eachOf = async <A>(
  all: ReadonlyArray<A>,
  run: (one: A) => Promise<void>,
) => {
  const left = [...all];
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let one = left.shift(); one !== undefined; one = left.shift())
        await run(one);
    }),
  );
};

export const playEverything = async (
  folder: string,
  world: Pick<FakeWorld, 'scenes'>,
): Promise<{
  readonly scenes: number;
  readonly moves: number;
  readonly problems: ReadonlyArray<string>;
}> => {
  const app = await openFakeApp(folder, 'scenes');
  const problems: Array<string> = [];
  const names = new Set<string>();
  const playable = new Map<string, SceneAsked>();

  const tried = async (asked: SceneAsked) => {
    const { problem, moves, errors } = await app.play(asked);
    problems.push(
      ...[...(problem === null ? [] : [problem]), ...errors].map(
        (why) => `${nameOf(asked)}: ${why}`,
      ),
    );
    return moves;
  };

  try {
    const blank = app.opensByItself();
    const scenes = Scene.list(world).map(({ id }) => id);
    await eachOf(
      scenes.flatMap((scene) => [
        { scene, size: 'desktop' } as const,
        { scene, size: 'phone' } as const,
      ]),
      async (asked) => {
        for (const { id: move, steps } of await tried(asked)) {
          names.add(move);
          const once = [asked.size, move, ...steps].join('\n');
          if (!playable.has(once)) playable.set(once, { ...asked, move });
        }
      },
    );
    await eachOf([...playable.values()], async (asked) => {
      await tried(asked);
    });
    const why = await blank;
    if (why !== null) problems.push(why);
    return { scenes: scenes.length, moves: names.size, problems };
  } finally {
    await app.close();
  }
};

export type Size = keyof typeof SIZES;

export interface SceneAsked {
  readonly scene: string;
  readonly move?: string;
  readonly size?: Size;
}

export interface FlowAsked {
  readonly flow: string;
  readonly size?: Size;
}

export type Asked = SceneAsked | FlowAsked;

export interface Played extends Answer {
  readonly errors: ReadonlyArray<string>;
}
