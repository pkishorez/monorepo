import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  addTodos,
  button,
  connected,
  keptFor,
  openTab,
  see,
  until,
  writeTodo,
} from './shared/index.ts';

export default scenario('Sign out', async (run) => {
  const { page, person } = await connected(run);
  await run.step('Add Todos, and write one', async () => {
    await addTodos(page);
    await writeTodo(page, 'Water the plants');
    expect((await keptFor(page, person.account)).length).toBeGreaterThan(0);
  });
  await run.step('Sign out, and nothing is left on this device', async () => {
    await openTab(page, 'Computers');
    await page.getByRole('button', { name: /^Accounts/ }).click();
    await page.getByRole('menuitem', { name: /^Sign out of/ }).click();
    await see(button(page, 'Continue with Google'));
    await until(() => keptFor(page, person.account)).toEqual([]);
  });
});
