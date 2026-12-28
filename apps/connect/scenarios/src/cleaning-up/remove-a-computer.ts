import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  addButtons,
  addTodos,
  approve,
  connected,
  keptIn,
  openTab,
  see,
  todo,
  until,
  writeTodo,
} from '../shared/index.ts';

export default scenario(
  'A removed Computer takes only its own data with it',
  async (run) => {
    const { page, person } = await connected(run);
    const computers = async () =>
      new Set(
        (
          await keptIn(page, `account/${person.account}/app/todos/computerId/`)
        ).map((path) => path.split('/computerId/')[1]?.split('/')[0]),
      ).size;
    await run.step('Write a todo on a first Computer', async () => {
      await addTodos(page);
      await writeTodo(page, 'Water the plants');
      await until(computers).toBe(1);
    });
    const second = await run.start('connect/launcher');
    await run.step('Run Todos on a second one too', async () => {
      await approve(page, second);
      await expect(addButtons(page)).toHaveCount(2);
      const without = page
        .getByRole('button', { name: 'Add an App to' })
        .last();
      await without.click();
      await page
        .getByRole('button', { name: 'Add Todos', exact: true })
        .click();
      await openTab(page, 'Todos');
      await until(computers).toBe(2);
    });
    await run.step('Stop the second, and remove it', async () => {
      await openTab(page, 'Computers');
      const more = page.getByRole('button', { name: /^More for / });
      await more.last().click();
      await page.getByRole('menuitem', { name: 'Stop this Computer' }).click();
      await more.last().click();
      await page.getByRole('menuitem', { name: /^Remove / }).click();
      await page.getByRole('button', { name: 'Remove', exact: true }).click();
      await expect(addButtons(page)).toHaveCount(1);
    });
    await run.step('Its rows are gone, and the first’s are here', async () => {
      await until(computers).toBe(1);
      await openTab(page, 'Todos');
      await see(todo(page, 'Water the plants'));
    });
  },
);
