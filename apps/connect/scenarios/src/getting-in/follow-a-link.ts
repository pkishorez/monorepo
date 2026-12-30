import type { Page } from 'playwright-core';
import { scenario } from '@kestack/workbench/scenario';
import {
  LAPTOP,
  openOn,
  PHONE,
  see,
  seeSignedOut,
  signedIn,
  signIn,
  until,
  withAComputer,
} from '../shared/index.ts';

const COMPUTER = /\/computers\/[^/]+$/;

const agents = (page: Page) => page.getByRole('list', { name: /^Agents on / });

export default scenario(
  {
    name: 'Open a link before signing in',
    about:
      'A link to a Computer, opened signed out on a phone, is where you are once you sign in.',
    after: withAComputer,
  },
  async (run, { person, cloudUi }) => {
    const { page } = await signedIn(run, LAPTOP, cloudUi, person);
    const link = await run.step('Copy the address of a Computer', async () => {
      await page.getByRole('heading', { level: 2 }).getByRole('button').click();
      await see(agents(page));
      await until(() => page.url()).toMatch(COMPUTER);
      return page.url();
    });
    const phone = await openOn(run, PHONE, cloudUi);
    await run.step('Open it signed out, and be asked to sign in', async () => {
      await phone.goto(link);
      await seeSignedOut(phone);
    });
    await run.step('Sign in, and be at that Computer', async () => {
      await signIn(phone, person);
      await see(agents(phone));
      await until(() => phone.url()).toBe(link);
    });
  },
);
