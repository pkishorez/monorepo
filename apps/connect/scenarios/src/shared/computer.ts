import type { Page } from 'playwright-core';
import type { Started } from '@kestack/workbench/scenario';
import { button } from './page.ts';

export const approve = async (page: Page, computer: Started) => {
  const link = await computer.printed(/To sign in, open (\S+)/);
  const tab = await page.context().newPage();
  await tab.goto(link);
  await button(tab, 'Approve').click();
  await computer.printed(/Connect is Online/);
  await tab.close();
};
