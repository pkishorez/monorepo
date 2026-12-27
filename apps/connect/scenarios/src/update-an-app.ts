import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  addTodos,
  button,
  connected,
  connectStarts,
  NEW_TODO_TITLE,
  openTab,
  publishNewTodos,
  reloadUntilOffered,
  see,
  seesTodosElsewhere,
  todos,
  writeTodo,
} from './shared/index.ts';

export default scenario('Update an App', async (run) => {
  const on = await connected(run);
  const { page, computer } = on;
  await run.step('Add Todos, and write one', async () => {
    await addTodos(page);
    await writeTodo(page, 'Water the plants');
  });
  await run.step('Publish a new Todos', () => publishNewTodos(run));
  await run.step('Reload, and only Todos will restart', async () => {
    await openTab(page, 'Computers');
    await reloadUntilOffered(page, 'New: Todos. Todos will restart.');
  });
  await run.step('Update, and the todo is in the new Todos', async () => {
    await button(page, 'Update').click();
    await expect(page.getByText('Update available')).toHaveCount(0);
    await openTab(page, 'Todos');
    await see(todos(page).getByText('Water the plants'));
    await writeTodo(page, 'Feed the cat');
    await todos(page).getByRole('button', { name: 'Add', exact: true }).click();
    await see(todos(page).getByText(NEW_TODO_TITLE));
    expect(await connectStarts(computer)).toBe(1);
  });
  await run.step('Another browser, which kept nothing, has both todos', () =>
    seesTodosElsewhere(run, on, ['Water the plants', 'Feed the cat']),
  );
});
