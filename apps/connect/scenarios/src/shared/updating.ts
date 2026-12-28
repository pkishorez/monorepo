import type { Page } from 'playwright-core';
import { expect } from 'playwright/test';
import { button, see } from './page.ts';

const SOON = 2_000;

const todosTile = (page: Page) =>
  page.getByRole('button', { name: /^Todos on / });

const check = (page: Page) =>
  button(page, 'Check for updates').click({ timeout: SOON });

export const checkUntilOffered = async (page: Page) => {
  const offered = button(page, 'Update');
  await button(page, 'Connect').click();
  await expect(async () => {
    if (!(await offered.isVisible())) await check(page);
    await expect(offered).toBeVisible({ timeout: SOON });
  }).toPass({ timeout: 30_000 });
};

export const checkUntilTodosHasOne = async (page: Page) => {
  const offered = page.locator(
    '[aria-label^="Todos on "][aria-description="Update available"]',
  );
  await button(page, 'Connect').click();
  await expect(async () => {
    await check(page);
    await expect(offered).toBeVisible({ timeout: SOON });
  }).toPass({ timeout: 30_000 });
  await see(button(page, 'Check for updates'));
  await closeDrawer(page);
};

export const updateTodos = async (page: Page) => {
  await todosTile(page).click();
  await see(page.getByText('Todos will restart.'));
  await button(page, 'Update').click();
  await expect(page.getByText('Todos will restart.')).toHaveCount(0, {
    timeout: 30_000,
  });
  await closeDrawer(page);
};

const closeDrawer = async (page: Page) => {
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
};
