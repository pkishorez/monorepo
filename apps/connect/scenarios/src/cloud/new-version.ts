import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  connected,
  LAPTOP,
  publish,
  publishWithoutScript,
  seeConnect,
  seeNewerRefused,
  seeNewerWaits,
  seeSavedForOffline,
  versionShown,
} from '../shared/index.ts';
import type { Version } from '../shared/index.ts';

export default scenario('A new version', async (run) => {
  await run.start('connect/ui-to-update');
  await publish('first');
  const { page } = await connected(run, LAPTOP, 'connect/ui-to-update');
  const seeVersion = async (version: Version) => {
    await seeConnect(page);
    expect(await versionShown(page)).toBe(version);
  };
  const reloadInto = (version: Version) =>
    expect(async () => {
      await page.reload();
      await seeVersion(version);
    }).toPass({ timeout: 30_000 });
  await run.step(
    'A second version goes live, and the open page goes on as it was',
    async () => {
      await seeVersion('first');
      await seeSavedForOffline(page);
      await publish('second');
      await page.reload();
      await seeNewerWaits(page);
      await seeVersion('first');
    },
  );
  await run.step('Reload, and it is the second', () => reloadInto('second'));
  await run.step('A third is broken, and is never used', async () => {
    await publishWithoutScript('third');
    await seeNewerRefused(page);
    await page.reload();
    await seeVersion('second');
  });
  await run.step('It is put right, and arrives', async () => {
    await publish('third');
    await reloadInto('third');
  });
});
