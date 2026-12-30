import type { Page } from 'playwright-core';
import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  LAPTOP,
  PHONE,
  publish,
  seeConnect,
  seeNewerWaits,
  seeNoConnect,
  seeSavedForOffline,
  seeSignedInAs,
  signedIn,
  versionShown,
  withAComputer,
} from '../shared/index.ts';
import type { Version } from '../shared/index.ts';

const seeVersion = async (page: Page, version: Version<'ui-to-rescue'>) =>
  expect(await versionShown(page)).toBe(version);

export default scenario(
  {
    name: 'A broken version is published',
    about:
      'It is stuck on a laptop and a phone, and Connect opens on neither. Publishing a fix clears both, and Connect opens again.',
    after: withAComputer,
  },
  async (run, { person }) => {
    const website = await run.start('connect/ui-to-rescue');
    await publish('ui-to-rescue', 'first');
    const devices = [
      await signedIn(run, LAPTOP, website, person),
      await signedIn(run, PHONE, website, person),
    ];
    const onEach = (
      work: (device: (typeof devices)[number]) => Promise<void>,
    ) => Promise.all(devices.map(work));
    await run.step('A broken version goes live, and reaches both', async () => {
      await onEach(({ page }) => seeSavedForOffline(page));
      await publish('ui-to-rescue', 'broken');
      await onEach(async ({ page }) => {
        await page.reload();
        await seeNewerWaits(page);
        await expect(async () => {
          await page.reload();
          await seeVersion(page, 'broken');
        }).toPass({ timeout: 30_000 });
      });
    });
    await run.step('Reload, and Connect still does not open', () =>
      onEach(async ({ page }) => {
        const crash = page.waitForEvent('pageerror');
        await page.reload();
        expect((await crash).message).toContain('This version is broken');
        await seeVersion(page, 'broken');
        await seeNoConnect(page);
      }),
    );
    await run.step(
      'The fix goes live: open it once, and it is back',
      async () => {
        await publish('ui-to-rescue', 'fixed');
        await onEach(async ({ page, downloaded }) => {
          await page.reload();
          await seeConnect(page);
          await seeVersion(page, 'fixed');
          await seeSignedInAs(page, person);
          expect(downloaded).toHaveLength(2);
        });
      },
    );
    await run.step('Reload, and nothing is cleared again', () =>
      onEach(async ({ page, downloaded }) => {
        await seeSavedForOffline(page);
        await page.reload();
        await seeConnect(page);
        expect(downloaded).toHaveLength(2);
      }),
    );
  },
);
