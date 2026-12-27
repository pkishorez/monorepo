import type { Page } from 'playwright-core';
import { expect } from 'playwright/test';
import { button, see } from './page.ts';

const SOON = 2_000;

export const checkUntilOffered = async (page: Page, line: string) => {
  await button(page, 'Connect').click();
  await expect(async () => {
    await button(page, 'Check for updates').click({ timeout: SOON });
    await expect(page.getByText(line)).toBeVisible({ timeout: SOON });
  }).toPass({ timeout: 30_000 });
};

export const updateAndClose = async (page: Page) => {
  await button(page, 'Update').click();
  await see(button(page, 'Check for updates'));
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
};
