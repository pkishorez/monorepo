import { readdir } from 'node:fs/promises';
import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  addTodos,
  connected,
  openTab,
  savedOn,
  see,
  todos,
  writeTodo,
} from '../shared/index.ts';

export default scenario('Add an App', async (run) => {
  const { page, computer } = await connected(run);
  await run.step(
    'Add Todos, and write one, which the Computer saves',
    async () => {
      await addTodos(page);
      await writeTodo(page, 'Water the plants');
      await savedOn(run, computer, 'Water the plants');
    },
  );
  await run.step(
    'Open the page again, and the todo is still there',
    async () => {
      await page.reload();
      await openTab(page, 'Todos');
      await see(todos(page).getByText('Water the plants'));
    },
  );
  await run.step('Its files and its data are on the Computer', async () => {
    const files = await readdir(await run.data(computer), { recursive: true });
    expect(files).toContainEqual(
      expect.stringMatching(/apps\/todos\/[0-9a-f]{64}\/server\.mjs$/),
    );
    expect(files).toContainEqual(
      expect.stringMatching(/apps\/todos\/data\/app\.sqlite$/),
    );
  });
});
