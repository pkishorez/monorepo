import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  button,
  connected,
  damageSavedConnect,
  LAPTOP,
  removeSavedConnect,
  see,
  seeConnect,
  seeSignedInAs,
} from '../shared/index.ts';

export default scenario('Connect won’t open', async (run) => {
  const { page, person, downloaded } = await connected(run, LAPTOP);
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
});
