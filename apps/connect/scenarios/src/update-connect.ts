import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  addTodos,
  button,
  checkUntilOffered,
  connected,
  connectStarts,
  NEW_CONNECT_BUTTON,
  openTab,
  publishNewConnect,
  see,
  seesTodosElsewhere,
  todos,
  until,
  writeTodo,
} from './shared/index.ts';

export default scenario('Update Connect', async (run) => {
  const on = await connected(run);
  const { page, computer } = on;
  await run.step('Add Todos, and write one', async () => {
    await addTodos(page);
    await writeTodo(page, 'Water the plants');
  });
  await run.step('Publish a new Connect', () => publishNewConnect(run));
  await run.step(
    'Check for updates, and nothing changed by itself',
    async () => {
      await openTab(page, 'Computers');
      await checkUntilOffered(page, 'Update available');
      await expect(button(page, NEW_CONNECT_BUTTON)).toHaveCount(0);
      expect(await connectStarts(computer)).toBe(1);
    },
  );
  await run.step('Update, and the page opens the new Connect', async () => {
    await button(page, 'Update').click();
    await see(button(page, NEW_CONNECT_BUTTON));
    await until(() => connectStarts(computer)).toBe(2);
    await expect(page.getByText('Waiting to update')).toHaveCount(0);
  });
  await run.step('The todo is still there, and one more is saved', async () => {
    await openTab(page, 'Todos');
    await see(todos(page).getByText('Water the plants'));
    await writeTodo(page, 'Feed the cat');
  });
  await run.step('Another browser, which kept nothing, has both todos', () =>
    seesTodosElsewhere(run, on, ['Water the plants', 'Feed the cat']),
  );
});
