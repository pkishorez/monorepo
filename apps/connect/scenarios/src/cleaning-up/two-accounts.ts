import { expect } from 'playwright/test';
import type { Page } from 'playwright-core';
import { scenario } from '@kestack/workbench/scenario';
import {
  addTodos,
  approve,
  button,
  connected,
  downloadsOf,
  keptIn,
  newPerson,
  openTab,
  savedOn,
  see,
  seeNone,
  signIn,
  todo,
  until,
  writeTodo,
} from '../shared/index.ts';

const pick = async (page: Page, name: string) => {
  await openTab(page, 'Computers');
  await page.getByRole('button', { name: /^Accounts/ }).click();
  await page.getByRole('menuitem', { name, exact: true }).click();
};

export default scenario(
  'Signing out deletes that account’s data, and switching deletes nothing',
  async (run) => {
    const here = await connected(run);
    const { page, computer, person: first } = here;
    const second = newPerson();
    const kept = (account: string) => () => keptIn(page, `account/${account}/`);
    const downloads = downloadsOf(page);
    await run.step('The first account writes a todo', async () => {
      await addTodos(page);
      await writeTodo(page, 'Water the plants');
      await savedOn(run, computer, 'Water the plants');
      await until(kept(first.account)).not.toEqual([]);
    });
    const other = await run.start('connect/launcher');
    await run.step('Add a second account, with its own', async () => {
      await signIn(page, second, here);
      await approve(page, other);
      await addTodos(page);
      await writeTodo(page, 'Call the bank');
      await savedOn(run, other, 'Call the bank');
      await until(kept(second.account)).not.toEqual([]);
      await seeNone(todo(page, 'Water the plants'));
    });
    await run.step('Switch, and both accounts keep their data', async () => {
      const before = await kept(second.account)();
      downloads.length = 0;
      await pick(page, `Switch to ${first.email}`);
      await openTab(page, 'Todos');
      await see(todo(page, 'Water the plants'));
      await seeNone(todo(page, 'Call the bank'));
      expect(await kept(second.account)()).toEqual(before);
      expect(downloads).toEqual([]);
    });
    await run.step(
      'Sign out of the first, and only its data goes',
      async () => {
        await pick(page, `Sign out of ${first.email}`);
        await openTab(page, 'Todos');
        await see(todo(page, 'Call the bank'));
        await until(kept(first.account)).toEqual([]);
        expect(await kept(second.account)()).not.toEqual([]);
      },
    );
    await run.step('Sign out of the last, and nothing is left', async () => {
      await pick(page, `Sign out of ${second.email}`);
      await see(button(page, 'Continue with Google'));
      await until(() => keptIn(page, 'account/')).toEqual([]);
    });
  },
);
