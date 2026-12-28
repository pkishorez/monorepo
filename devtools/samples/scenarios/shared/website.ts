import type { Page } from 'playwright-core';
import { button, gone, see } from './page.ts';

export const todos = (page: Page) => page.getByRole('list', { name: 'Todos' });

export const addTodo = async (page: Page, title: string) => {
  await button(page, 'Add todo').click();
  await page.getByRole('textbox', { name: 'What to do' }).fill(title);
  await button(page, 'Save').click();
  await gone(page.getByRole('dialog'));
  await see(todos(page).getByText(title));
};

export const signInAsSomeoneNew = async (page: Page, as: string) => {
  await page.getByRole('textbox', { name: 'Someone else' }).fill(as);
  await button(page, 'Sign in').click();
};

export const openAccounts = (page: Page) =>
  page.getByRole('button', { name: /^Accounts\. Signed in as/ }).click();

export const pickInAccounts = async (page: Page, name: string) => {
  await openAccounts(page);
  await page.getByRole('menuitem', { name }).click();
};
