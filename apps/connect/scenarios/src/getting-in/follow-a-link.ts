import type { Page } from 'playwright-core';
import { scenario } from '@kestack/workbench/scenario';
import {
  button,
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

const AGENT = /\/computers\/[^/]+\/agents\/[^/]+$/;

const agent = (page: Page) =>
  page.getByRole('heading', { name: 'Claude', exact: true });

export default scenario(
  {
    name: 'Open a link before signing in',
    about:
      'A link to an agent of a Computer, opened signed out on a phone, is where you are once you sign in.',
    after: withAComputer,
  },
  async (run, { person, cloudUi }) => {
    const { page } = await signedIn(run, LAPTOP, cloudUi, person);
    const link = await run.step('Copy the address of an agent', async () => {
      await button(page, /^Claude/).click();
      await see(agent(page));
      await until(() => page.url()).toMatch(AGENT);
      return page.url();
    });
    const phone = await openOn(run, PHONE, cloudUi);
    await run.step('Open it signed out, and be asked to sign in', async () => {
      await phone.goto(link);
      await seeSignedOut(phone);
    });
    await run.step('Sign in, and be at that agent', async () => {
      await signIn(phone, person);
      await see(agent(phone));
      await until(() => phone.url()).toBe(link);
    });
  },
);
