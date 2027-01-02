import type { Page } from 'playwright-core';
import { expect } from 'playwright/test';
import { button, see } from './page.ts';
import type { Person } from './person.ts';

const computers = (page: Page) =>
  page
    .getByRole('navigation', { name: 'Connect' })
    .getByRole('button', { name: 'Computers', exact: true });

const settings = (page: Page, { email }: Person) =>
  button(page, `Settings. Signed in as ${email}`);

export const seeConnect = async (page: Page) => {
  await see(computers(page));
  await computers(page).click({ trial: true });
};

export const seeNoConnect = (page: Page) =>
  expect(computers(page)).toBeHidden();

export const seeSignedInAs = (page: Page, { email }: Person) =>
  see(
    button(
      page,
      new RegExp(`^(Accounts|Settings)\\. Signed in as ${email}$`),
    ).first(),
  );

export const seeSignedOut = (page: Page) =>
  see(button(page, 'Continue with Google'));

export const seeComputerOnline = (page: Page) =>
  see(page.getByRole('status').filter({ hasText: /^Online$/ }));

export const seeNoComputer = (page: Page) =>
  see(page.getByText('Bring your Computer'));

export const openSettings = (page: Page, person: Person) =>
  settings(page, person).click();

export const chooseInAccounts = async (
  page: Page,
  active: Person,
  choice: string,
) => {
  await openSettings(page, active);
  await button(page, `Accounts. Signed in as ${active.email}`).click();
  await button(page, choice).click();
};

export const reduceMotion = (page: Page) =>
  page.getByRole('switch', { name: 'Reduce motion' });

export const signOut = (page: Page, person: Person) =>
  chooseInAccounts(page, person, `Sign out of ${person.email}`);
