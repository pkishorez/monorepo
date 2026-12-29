import type { Locator, Page } from 'playwright-core';
import { expect } from 'playwright/test';

const LONGEST = { timeout: 30_000 };

export const button = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

export const see = (what: Locator) => expect(what).toBeVisible(LONGEST);

export const seeNone = (what: Locator) => expect(what).toHaveCount(0, LONGEST);

export const seeCount = (what: Locator, count: number) =>
  expect(what).toHaveCount(count, LONGEST);

export const until = <A>(
  read: () => A | Promise<A>,
  within: { readonly timeout: number } = LONGEST,
) => expect.poll(read, within);
