import type { Locator, Page } from 'playwright-core';
import { expect } from 'playwright/test';

const LONGEST = { timeout: 30_000 };

export const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

export const words = (page: Page, text: string) =>
  page.getByText(text, { exact: true });

export const see = (what: Locator) => expect(what).toBeVisible(LONGEST);

export const until = <A>(read: () => A | Promise<A>) =>
  expect.poll(read, LONGEST);
