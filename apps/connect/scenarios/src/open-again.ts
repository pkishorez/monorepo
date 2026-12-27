import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  addTodos,
  connected,
  downloadsOf,
  openTab,
  see,
  todos,
  writeTodo,
} from './shared/index.ts';

export default scenario('Open again', async (run) => {
  const { page, computer } = await connected(run);
  const downloads = downloadsOf(page);
  await run.step('Add Todos, which downloads its screens', async () => {
    await addTodos(page);
    await writeTodo(page, 'Water the plants');
    expect(downloads).toHaveLength(1);
  });
  await run.step('Open Connect again, and nothing downloads', async () => {
    downloads.length = 0;
    await page.reload();
    await openTab(page, 'Todos');
    await see(todos(page).getByText('Water the plants'));
    expect(downloads).toEqual([]);
  });
  await run.step('Open it with Cloud and the Computer gone', async () => {
    await run.stop(computer);
    await run.stop('connect/cloud-server');
    await page.reload();
    await openTab(page, 'Todos');
    await see(todos(page).getByText('Water the plants'));
  });
});
