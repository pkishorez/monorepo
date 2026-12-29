import type { Page } from 'playwright-core';
import { expect } from 'playwright/test';
import { button, see } from './page.ts';

const AT_ONCE = { timeout: 1_000 };

const tab = (page: Page, name: string) =>
  page
    .getByRole('navigation', { name: 'Connect' })
    .getByRole('button', { name, exact: true });

export const todos = (page: Page, app = 'Todos') =>
  page.frameLocator(`iframe[title="${app}"]`);

export const todo = (page: Page, title: string, app?: string) =>
  todos(page, app).getByRole('checkbox', { name: title, exact: true });

export const addTodo = (page: Page, app?: string) =>
  todos(page, app).getByRole('button', { name: 'Add', exact: true });

const nextDrawn = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((drawn) => {
        requestAnimationFrame(() => requestAnimationFrame(() => drawn()));
      }),
  );

export const openTab = async (page: Page, name: string) => {
  await tab(page, name).click();
  await nextDrawn(page);
};

export const seeTab = (page: Page, name: string) => see(tab(page, name));

export const seeNoTab = (page: Page, name: string) =>
  expect(tab(page, name)).toHaveCount(0);

export const addButtons = (page: Page) =>
  page.getByRole('button', { name: 'Add an App to' });

export const addTodos = async (page: Page, computer = 0) => {
  await addButtons(page).nth(computer).click();
  await button(page, 'Add Todos').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await openTab(page, 'Todos');
};

export const removeTodos = async (page: Page) => {
  await openTab(page, 'Computers');
  await page.getByRole('button', { name: /^Todos on / }).click();
  await page.getByRole('button', { name: /^Remove from / }).click();
};

export const writeTodo = async (page: Page, title: string, app?: string) => {
  await addTodo(page, app).click();
  await todos(page, app).getByRole('textbox').fill(title);
  await todos(page, app).getByRole('textbox').press('Enter');
  await see(todo(page, title, app));
};

export const seeAtOnce = (page: Page, title: string) =>
  expect(todo(page, title)).toBeVisible(AT_ONCE);

export const titles = (page: Page) =>
  todos(page)
    .getByRole('checkbox')
    .evaluateAll((all) => all.map((one) => one.getAttribute('aria-label')));
