import { randomUUID } from 'node:crypto';
import type { Page } from 'playwright-core';
import type { Started } from '@kestack/workbench/scenario';
import { button, gone, see } from './page.ts';

export const addressOf = ({ name, address }: Started) => {
  if (address === null) throw new Error(`${name} has no address.`);
  return address;
};

export const newPerson = (name: string) => {
  const as = `${name}-${randomUUID().slice(0, 8)}`;
  return { as, email: `${as}@kestack.test` };
};

export const signIn = async (
  page: Page,
  auth: Started,
  { as, to }: { readonly as: string; readonly to: Started },
) => {
  const asked = new URL('/api/auth/fake/sign-in', addressOf(auth));
  asked.searchParams.set('as', as);
  asked.searchParams.set('return_to', addressOf(to));
  await page.goto(asked.href);
};

export const removeOnHomePage = async (
  page: Page,
  auth: Started,
  name: string,
  verb: string,
) => {
  const back = page.url();
  await page.goto(addressOf(auth));
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
  await button(page.getByRole('dialog'), verb).click();
  await gone(page.getByRole('dialog'));
  await see(page.getByRole('main'));
  await page.goto(back);
};
