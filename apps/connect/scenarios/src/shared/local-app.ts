import {
  cp,
  mkdtemp,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from 'playwright-core';
import { expect } from 'playwright/test';
import { button } from './page.ts';

const TODOS = fileURLToPath(new URL('../../../apps/todos/', import.meta.url));
const OPEN_TO_ALL = '/tmp';
const COPIED = ['package.json', 'src'];

export const todosInAFolder = async () => {
  const root = await mkdtemp(join(await realpath(OPEN_TO_ALL), 'connect-'));
  const folder = join(root, 'my-todos');
  for (const name of COPIED)
    await cp(join(TODOS, name), join(folder, name), { recursive: true });
  await symlink(join(TODOS, 'node_modules'), join(folder, 'node_modules'));
  return {
    root,
    change: async (file: string, from: string, to: string) => {
      const path = join(folder, file);
      const code = await readFile(path, 'utf8');
      if (!code.includes(from)) throw new Error(`${file} has no “${from}”`);
      await writeFile(path, code.replace(from, to));
    },
    remove: () => rm(root, { recursive: true }),
  };
};

export const addFromFolder = async (page: Page, root: string, name: string) => {
  await page.getByRole('button', { name: 'Add an App to' }).click();
  await button(page, 'From a folder').click();
  await page
    .getByRole('navigation', { name: 'Folder' })
    .getByRole('button')
    .first()
    .click();
  for (const folder of root.split(sep).filter((one) => one !== ''))
    await page.getByRole('option', { name: folder, exact: true }).click();
  await page.getByRole('option', { name: 'Todos, my-todos' }).click();
  await page.getByLabel('Name').fill(name);
  await button(page, 'Add and build').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
};
