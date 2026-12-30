import type { Page } from 'playwright-core';
import { expect } from 'playwright/test';
import { versionInScript } from './website/index.ts';
import { until } from './page.ts';

const worker = (page: Page, which: 'active' | 'installing' | 'waiting') =>
  page.evaluate(
    async (which) =>
      (await navigator.serviceWorker.getRegistration())?.[which]?.state ?? null,
    which,
  );

export const seeSavedForOffline = (page: Page) =>
  until(() => worker(page, 'active')).toBe('activated');

export const seeNewerWaits = (page: Page) =>
  until(() => worker(page, 'waiting')).toBe('installed');

export const seeNewerRefused = async (page: Page) => {
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    await registration?.update().catch(() => {});
  });
  await until(() => worker(page, 'installing')).toBeNull();
  expect(await worker(page, 'waiting')).toBeNull();
};

export const versionShown = async (page: Page) => {
  const scripts = await page
    .locator('script[src]')
    .evaluateAll((all) => all.map((one) => one.getAttribute('src') ?? ''));
  return scripts.map(versionInScript).find((one) => one !== null) ?? null;
};
