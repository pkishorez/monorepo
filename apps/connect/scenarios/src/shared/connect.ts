import type { Page } from 'playwright-core';
import { expect } from 'playwright/test';
import { button, see } from './page.ts';
import type { Person } from './person.ts';

const computers = (page: Page) =>
  page
    .getByRole('navigation', { name: 'Connect' })
    .getByRole('button', { name: 'Computers', exact: true });

const accounts = (page: Page, { email }: Person) =>
  button(page, `Accounts. Signed in as ${email}`);

export const seeConnect = async (page: Page) => {
  await see(computers(page));
  await computers(page).click({ trial: true });
};

export const seeNoConnect = (page: Page) =>
  expect(computers(page)).toBeHidden();

export const seeSignedInAs = (page: Page, person: Person) =>
  see(accounts(page, person));

export const seeSignedOut = (page: Page) =>
  see(button(page, 'Continue with Google'));

export const seeComputerOnline = (page: Page) =>
  see(page.getByRole('status').filter({ hasText: /^Online$/ }));

export const seeNoComputer = (page: Page) =>
  see(page.getByText('Your first Computer goes here'));

export const chooseInAccounts = async (
  page: Page,
  active: Person,
  choice: string,
) => {
  await accounts(page, active).click();
  await page.getByRole('menuitem', { name: choice, exact: true }).click();
};

export const signOut = (page: Page, person: Person) =>
  chooseInAccounts(page, person, `Sign out of ${person.email}`);
