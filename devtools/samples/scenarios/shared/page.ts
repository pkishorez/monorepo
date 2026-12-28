import type { Locator, Page } from 'playwright-core';
import { expect } from 'playwright/test';

const LONGEST = { timeout: 30_000 };

export const button = (on: Page | Locator, name: string) =>
  on.getByRole('button', { name, exact: true });

export const see = (what: Locator) => expect(what).toBeVisible(LONGEST);

export const gone = (what: Locator) => expect(what).toHaveCount(0, LONGEST);

export const until = <A>(read: () => A | Promise<A>) =>
  expect.poll(read, LONGEST);
