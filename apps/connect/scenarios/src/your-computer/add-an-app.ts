import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  button,
  LAPTOP,
  see,
  signedIn,
  withAComputer,
} from '../shared/index.ts';

export default scenario(
  {
    name: 'Add an App, and take it off again',
    about:
      'An App added to a Computer runs there, opens in Connect, and is still there after a reload.',
    after: withAComputer,
    isAlone: true,
  },
  async (run, { person, cloudUi }) => {
    const { page } = await signedIn(run, LAPTOP, cloudUi, person);
    const app = button(page, /^Todos on /);
    await run.step('Add Todos to the Computer', async () => {
      await button(page, /^Add an App to /).click();
      await button(page, 'Add Todos').click();
      await see(app);
    });
    await run.step('Open it from its settings', async () => {
      await app.click();
      await button(page, 'Open').click();
      await see(
        page.frameLocator('iframe[title="Todos"]').getByRole('heading').first(),
      );
    });
    await run.step('Reload, and it is still there', async () => {
      await page.reload();
      await see(
        page.frameLocator('iframe[title="Todos"]').getByRole('heading').first(),
      );
    });
    await run.step('Remove it, and it leaves the Computer', async () => {
      await button(page, 'Computers').click();
      await app.click();
      await button(page, /^Remove from /).click();
      await see(button(page, 'Undo'));
      await expect(app).toHaveCount(0);
    });
  },
);
