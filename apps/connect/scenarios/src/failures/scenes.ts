import type { BrowserContext, Page } from 'playwright-core';
import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';

const LONGEST = { timeout: 30_000 };
const WORKERS = 3;
const RECYCLE_EVERY = 25;
const VIEWPORT = { width: 1280, height: 800 };

interface ListedScene {
  readonly name: string;
  readonly href: string;
}

const playOne = async (tab: Page, { name, href }: ListedScene) => {
  await tab.goto(href);
  await expect(tab).toHaveTitle(/^(Passed|Failed)/, LONGEST);
  const title = await tab.title();
  return title === 'Passed' ? null : { name, href, title };
};

export default scenario('What goes wrong, on a fake world', async (run) => {
  const world = await run.start('connect/world');
  const page = await run.browser(world);
  await page.goto(`${world.address}/scene.html`);
  const links = page.getByRole('link');
  await expect(links).not.toHaveCount(0);
  const scenes: ReadonlyArray<ListedScene> = await links.evaluateAll((all) =>
    all.map((one) => ({
      name: one.textContent ?? '',
      href: one instanceof HTMLAnchorElement ? one.href : '',
    })),
  );
  const browser = page.context().browser();
  await run.step(`Play all ${scenes.length} Scenes`, async () => {
    const problems: Array<{
      readonly name: string;
      readonly href: string;
      readonly title: string;
    }> = [];
    let next = 0;
    const workerCount = Math.min(WORKERS, Math.max(1, scenes.length));
    const runWorker = async (index: number) => {
      if (browser === null) {
        const tab = index === 0 ? page : await page.context().newPage();
        if (index > 0) await tab.setViewportSize(VIEWPORT);
        try {
          while (next < scenes.length) {
            const one = scenes[next++];
            if (one === undefined) break;
            const problem = await playOne(tab, one);
            if (problem !== null) problems.push(problem);
          }
        } finally {
          if (index > 0) await tab.close().catch(() => undefined);
        }
        return;
      }
      while (next < scenes.length) {
        const context: BrowserContext = await browser.newContext({
          viewport: VIEWPORT,
        });
        try {
          const tab = await context.newPage();
          for (
            let done = 0;
            done < RECYCLE_EVERY && next < scenes.length;
            done++
          ) {
            const one = scenes[next++];
            if (one === undefined) break;
            const problem = await playOne(tab, one);
            if (problem !== null) problems.push(problem);
          }
        } finally {
          await context.close().catch(() => undefined);
        }
      }
    };
    await Promise.all(
      Array.from({ length: workerCount }, (_, index) => runWorker(index)),
    );
    if (problems.length > 0) {
      const first = problems[0];
      if (first !== undefined) {
        await page.goto(first.href);
        await expect(page).toHaveTitle(/^(Passed|Failed)/, LONGEST);
      }
      throw new Error(
        `${problems.length} of ${scenes.length} Scenes failed:\n${problems
          .map(({ name, title }) => `${name}: ${title}`)
          .join('\n')}`,
      );
    }
  });
});
