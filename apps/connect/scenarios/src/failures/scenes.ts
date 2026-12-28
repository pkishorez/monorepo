import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';

const LONGEST = { timeout: 30_000 };

export default scenario('What goes wrong, on a fake world', async (run) => {
  const world = await run.start('connect/world');
  const page = await run.browser(world);
  await page.goto(`${world.address}/scene.html`);
  const links = page.getByRole('link');
  await expect(links).not.toHaveCount(0);
  const scenes = await links.evaluateAll((all) =>
    all.map((one) => ({
      name: one.textContent ?? '',
      href: one instanceof HTMLAnchorElement ? one.href : '',
    })),
  );
  const failed: Array<string> = [];
  for (const { name, href } of scenes)
    await run
      .step(name, async () => {
        await page.goto(href);
        await expect(page).toHaveTitle(/^(Passed|Failed)/, LONGEST);
        expect(await page.title()).toBe('Passed');
      })
      .catch(() => failed.push(name));
  if (failed.length > 0)
    throw new Error(`${failed.length} of ${scenes.length} Scenes failed.`);
});
