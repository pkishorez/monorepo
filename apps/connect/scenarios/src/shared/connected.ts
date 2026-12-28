import { randomUUID } from 'node:crypto';
import type { Page } from 'playwright-core';
import type { Run, Started } from '@kestack/workbench/scenario';
import { button, see, until } from './page.ts';

export interface Person {
  readonly as: string;
  readonly account: string;
}

export const newPerson = (): Person => {
  const as = `agent-${randomUUID().slice(0, 8)}`;
  return { as, account: `fake-${as}` };
};

const LINK = /To sign in, open (\S+)/g;

const lastLink = async (computer: Started) =>
  [...(await computer.log()).matchAll(LINK)].at(-1)?.[1] ?? '';

export const signIn = async (
  page: Page,
  { as }: Person,
  { auth, cloudUi }: { readonly auth: Started; readonly cloudUi: Started },
) => {
  const asked = new URL('/api/auth/fake/sign-in', auth.address ?? '');
  asked.searchParams.set('as', as);
  asked.searchParams.set('return_to', cloudUi.address ?? '');
  await page.goto(asked.href);
};

export const approve = async (page: Page, computer: Started) => {
  await until(() => lastLink(computer)).not.toBe('');
  const back = page.url();
  await page.goto(await lastLink(computer));
  await button(page, 'Approve').click();
  await until(() => computer.log()).toContain('Connect is Online');
  await page.goto(back);
};

export const connected = async (run: Run) => {
  const person = newPerson();
  const [auth, cloud, cloudUi] = await run.start(
    'auth',
    'connect/cloud-server',
    'connect/cloud-ui',
  );
  const page = await run.browser(cloudUi);
  const computer = await run.start('connect/launcher');
  await run.step('Sign in, and connect a Computer', async () => {
    await signIn(page, person, { auth, cloudUi });
    await approve(page, computer);
    await see(page.getByText('Your Apps go here'));
  });
  return { person, cloud, page, computer };
};
