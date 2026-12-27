import type { Page } from 'playwright-core';
import { expect } from 'playwright/test';
import { button } from './page.ts';

const SOON = 2_000;

export const reloadUntilOffered = (page: Page, line: string) =>
  expect(async () => {
    await button(page, 'Reload').click();
    await expect(page.getByText(line)).toBeVisible({ timeout: SOON });
  }).toPass({ timeout: 30_000 });
