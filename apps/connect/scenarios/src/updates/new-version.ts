import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  LAPTOP,
  publish,
  publishWithoutScript,
  seeConnect,
  seeNewerRefused,
  seeNewerWaits,
  seeSavedForOffline,
  signedIn,
  versionShown,
  withAComputer,
} from '../shared/index.ts';
import type { Version } from '../shared/index.ts';

export default scenario(
  {
    name: 'A new version is published',
    about:
      'The open page goes on as it was, and the next visit has the new one. A version that did not arrive whole is never used.',
    after: withAComputer,
  },
  async (run, { person }) => {
    const website = await run.start('connect/ui-to-update');
    await publish('ui-to-update', 'first');
    const { page } = await signedIn(run, LAPTOP, website, person);
    const seeVersion = async (version: Version<'ui-to-update'>) => {
      await seeConnect(page);
      expect(await versionShown(page)).toBe(version);
    };
    const reloadInto = (version: Version<'ui-to-update'>) =>
      expect(async () => {
        await page.reload();
        await seeVersion(version);
      }).toPass({ timeout: 30_000 });
    await run.step(
      'A second version goes live, and the open page goes on as it was',
      async () => {
        await seeVersion('first');
        await seeSavedForOffline(page);
        await publish('ui-to-update', 'second');
        await page.reload();
        await seeNewerWaits(page);
        await seeVersion('first');
      },
    );
    await run.step('Reload, and it is the second', () => reloadInto('second'));
    await run.step('A third is broken, and is never used', async () => {
      await publishWithoutScript('ui-to-update', 'third');
      await seeNewerRefused(page);
      await page.reload();
      await seeVersion('second');
    });
    await run.step('It is put right, and arrives', async () => {
      await publish('ui-to-update', 'third');
      await page.reload();
      await seeNewerWaits(page);
      await reloadInto('third');
    });
  },
);
