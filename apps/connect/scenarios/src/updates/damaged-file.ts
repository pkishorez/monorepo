import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  button,
  damageSavedConnect,
  LAPTOP,
  removeSavedConnect,
  see,
  seeConnect,
  seeSignedInAs,
  signedIn,
  withAComputer,
} from '../shared/index.ts';

export default scenario(
  {
    name: 'Connect’s own file is lost or damaged',
    about:
      'A device keeps a copy of Connect. When it is lost, it is downloaded again. When it is damaged, Connect says so, and Reset Connect fixes it.',
    after: withAComputer,
  },
  async (run, { person, cloudUi }) => {
    const { page, downloaded } = await signedIn(run, LAPTOP, cloudUi, person);
    await run.step('Its saved file is gone: it gets it again', async () => {
      const downloads = downloaded.length;
      await removeSavedConnect(page);
      await page.reload();
      await seeConnect(page);
      expect(downloaded).toHaveLength(downloads + 1);
    });
    await run.step('Its saved file is damaged: it says so', async () => {
      await damageSavedConnect(page);
      await page.reload();
      await see(page.getByText('Connect stopped working'));
    });
    await run.step('Reset Connect, and it opens', async () => {
      await button(page, 'Reset Connect').click();
      await seeConnect(page);
      await seeSignedInAs(page, person);
    });
    await run.step('Reload, and it still opens', async () => {
      await page.reload();
      await seeConnect(page);
    });
  },
);
