import type { Page } from 'playwright-core';
import { expect } from 'playwright/test';
import { button, see } from './page.ts';

const tab = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: 'Connect' })
    .getByRole('button', { name, exact: true });

export const todos = (page: Page) => page.frameLocator('iframe[title=Todos]');

export const openTab = (page: Page, name: string) => tab(page, name).click();

export const computerRows = (page: Page) =>
  page.getByRole('list', { name: 'Computers' }).getByRole('button');

export const addTodos = async (page: Page) => {
  await computerRows(page).first().click();
  await button(page, 'Add an App').click();
  await button(page, 'Add Todos').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await openTab(page, 'Todos');
};

export const writeTodo = async (page: Page, todo: string) => {
  const app = todos(page);
  await app.getByRole('button', { name: 'Add', exact: true }).click();
  await app.getByRole('textbox').fill(todo);
  await app.getByRole('textbox').press('Enter');
  await see(app.getByText(todo));
};
