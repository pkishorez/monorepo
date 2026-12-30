import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  button,
  keptFor,
  keptForAnyone,
  LAPTOP,
  openOn,
  PHONE,
  seeConnect,
  seeSignedOut,
  signedIn,
  signIn,
  signOut,
  until,
  withAComputer,
} from '../shared/index.ts';

export default scenario(
  {
    name: 'Sign out from another tab or device',
    about: 'This page follows, and nothing of yours stays on it.',
    after: withAComputer,
    isAlone: true,
  },
  async (run, { person, auth, cloudUi }) => {
    const { page } = await signedIn(run, LAPTOP, cloudUi, person);
    await run.step(
      'Sign out in another tab, and this one follows, with nothing left',
      async () => {
        expect(await keptFor(page, person)).not.toEqual([]);
        const tab = await page.context().newPage();
        await tab.goto(cloudUi.address ?? '');
        await seeConnect(tab);
        await signOut(tab, person);
        await seeSignedOut(tab);
        await seeSignedOut(page);
        await tab.close();
        await until(() => keptForAnyone(page)).toEqual([]);
      },
    );
    await run.step('Sign in again', async () => {
      await signIn(page, person);
      await seeConnect(page);
      expect(await keptFor(page, person)).not.toEqual([]);
    });
    const phone = await openOn(run, PHONE, cloudUi);
    await run.step('Sign the laptop out from a phone', async () => {
      await signIn(phone, person);
      await seeConnect(phone);
      await phone.goto(auth.address ?? '');
      await button(phone, /^A browser on /).click();
      await button(phone, /^Sign out of A browser on /).click();
      await until(() => phone.getByRole('dialog').count()).toBe(0);
    });
    await run.step(
      'Open Connect on the laptop: signed out, with nothing left',
      async () => {
        await page.reload();
        await seeSignedOut(page);
        await until(() => keptForAnyone(page)).toEqual([]);
      },
    );
  },
);
