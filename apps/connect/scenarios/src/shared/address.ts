import type { Page } from 'playwright-core';
import { until } from './page.ts';

export const addressNow = (page: Page) => new URL(page.url()).pathname;

export const seeAddress = (page: Page, address: string | RegExp) =>
  typeof address === 'string'
    ? until(() => addressNow(page)).toBe(address)
    : until(() => addressNow(page)).toMatch(address);

export const openLink = async (page: Page, address: string) => {
  const link = new URL(page.url());
  link.pathname = address;
  await page.goto(link.href);
};
