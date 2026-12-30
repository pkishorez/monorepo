import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  approve,
  button,
  chooseInAccounts,
  chooseInGoogle,
  keptFor,
  keptForAnyone,
  LAPTOP,
  newPerson,
  openSettings,
  reduceMotion,
  seeConnect,
  seeNoComputer,
  seeSignedInAs,
  seeSignedOut,
  signedIn,
  signOut,
  until,
  withAComputer,
} from '../shared/index.ts';

export default scenario(
  {
    name: 'Use two accounts on one device',
    about:
      'Switching loses nothing. Signing out takes that account’s data off the device, and only that.',
    after: withAComputer,
    isAlone: true,
  },
  async (run, { person: first, cloudUi }) => {
    const { page, downloaded } = await signedIn(run, LAPTOP, cloudUi, first);
    const second = newPerson();
    const other = await run.start('connect/launcher');
    await run.step('Add a second account, with its own Computer', async () => {
      await chooseInAccounts(page, first, 'Add another account');
      await chooseInGoogle(page, second);
      await seeNoComputer(page);
      await approve(page, other);
      await seeConnect(page);
      await seeSignedInAs(page, second);
    });
    await run.step('Switch to the first, and nothing is lost', async () => {
      const before = await keptFor(page, second);
      expect(before).not.toEqual([]);
      const downloads = downloaded.length;
      await chooseInAccounts(page, second, `Switch to ${first.email}`);
      await seeSignedInAs(page, first);
      await seeConnect(page);
      expect(await keptFor(page, second)).toEqual(
        expect.arrayContaining(before),
      );
      expect(downloaded).toHaveLength(downloads);
    });
    await run.step('Sign out of it, and only its data goes', async () => {
      await signOut(page, first);
      await seeSignedInAs(page, second);
      await seeConnect(page);
      await until(() => keptFor(page, first)).toEqual([]);
      expect(await keptFor(page, second)).not.toEqual([]);
    });
    await run.step('Ask for less motion on this device', async () => {
      await openSettings(page, second);
      await reduceMotion(page).click();
      await expect(reduceMotion(page)).toBeChecked();
      await page.keyboard.press('Escape');
    });
    await run.step(
      'Sign out of the last, and only what the device was asked is left',
      async () => {
        await signOut(page, second);
        await seeSignedOut(page);
        await until(() => keptForAnyone(page)).toEqual([]);
        await expect(page.locator('html')).toHaveAttribute(
          'data-reduce-motion',
          'on',
        );
      },
    );
  },
);
