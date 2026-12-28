import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Page } from 'playwright-core';
import type { Run, Started } from '@kestack/workbench/scenario';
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

interface Tokens {
  readonly access_token: string;
  readonly expires_in: number;
}

export const tokensFor = async (
  run: Run,
  {
    page,
    partner,
    api,
  }: {
    readonly page: Page;
    readonly partner: Started;
    readonly api: string;
  },
) => {
  const visitor = (await page.context().cookies(page.url())).find(
    ({ name }) => name === 'visitor',
  );
  const file = join(
    await run.data(partner),
    visitor?.value ?? '',
    `${api}.json`,
  );
  const { tokens } = JSON.parse(await readFile(file, 'utf8')) as {
    readonly tokens: Tokens;
  };
  return tokens;
};
