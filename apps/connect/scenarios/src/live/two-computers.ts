import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  addButtons,
  addTodos,
  approve,
  connected,
  openTab,
  see,
  todos,
  writeTodo,
} from '../shared/index.ts';

const AWAY = 'Can’t reach it';

export default scenario('Two Computers', async (run) => {
  const { page } = await connected(run);
  await run.step('Add Todos to the first, and write one', async () => {
    await addTodos(page);
    await writeTodo(page, 'Water the plants');
  });
  const second = await run.start('connect/launcher');
  await run.step('Connect a second Computer', async () => {
    await openTab(page, 'Computers');
    await approve(page, second);
    await expect(addButtons(page)).toHaveCount(2);
  });
  await run.step('The second goes offline', async () => {
    await run.stop(second);
    await see(page.getByText(AWAY));
  });
  await run.step('The first still works', async () => {
    await openTab(page, 'Todos');
    await see(todos(page).getByText('Water the plants'));
    await writeTodo(page, 'Feed the cat');
  });
  await run.step('The second comes back by itself', async () => {
    await openTab(page, 'Computers');
    await see(page.getByText(AWAY));
    await run.start(second);
    await expect(page.getByText(AWAY)).toHaveCount(0, { timeout: 30_000 });
  });
});
