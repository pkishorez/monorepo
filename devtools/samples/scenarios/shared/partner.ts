import type { Page } from 'playwright-core';
import { button, see } from './page.ts';

export const partOf = (page: Page, api: string) =>
  page.getByRole('region', { name: api, exact: true });

export const connectPartner = async (
  page: Page,
  api: string,
  without: ReadonlyArray<string> = [],
) => {
  await button(page, `Connect ${api}`).click();
  await see(page.getByText(`Partner wants to use ${api}`));
  for (const permission of without) await page.getByText(permission).click();
  await button(page, 'Allow').click();
  await see(button(page, `Renew access to ${api}`));
};

export const addWithPartner = async (page: Page, api: string, text: string) => {
  await page.getByLabel(`Add to ${api}`).fill(text);
  await button(partOf(page, api), 'Add').click();
};
