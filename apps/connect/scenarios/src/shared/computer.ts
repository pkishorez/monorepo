import type { Page } from 'playwright-core';
import type { Started } from '@kestack/workbench/scenario';
import { button, until } from './page.ts';

const LINK = /To sign in, open (\S+)/g;

const signInLink = async (computer: Started) =>
  [...(await computer.log()).matchAll(LINK)].at(-1)?.[1] ?? '';

export const approve = async (page: Page, computer: Started) => {
  await until(() => signInLink(computer)).not.toBe('');
  const tab = await page.context().newPage();
  await tab.goto(await signInLink(computer));
  await button(tab, 'Approve').click();
  await until(() => computer.log()).toContain('Connect is Online');
  await tab.close();
};
