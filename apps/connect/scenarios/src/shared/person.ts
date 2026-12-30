import { randomUUID } from 'node:crypto';
import type { Page } from 'playwright-core';
import { button } from './page.ts';

export interface Person {
  readonly name: string;
  readonly email: string;
  readonly account: string;
}

export const newPerson = (): Person => {
  const name = `agent-${randomUUID().slice(0, 8)}`;
  return { name, email: `${name}@kestack.test`, account: `fake-${name}` };
};

export const chooseInGoogle = async (page: Page, { name }: Person) => {
  await page.getByLabel('Someone else').fill(name);
  await button(page, 'Sign in').click();
};

export const signIn = async (page: Page, person: Person) => {
  await button(page, 'Continue with Google').click();
  await chooseInGoogle(page, person);
};
