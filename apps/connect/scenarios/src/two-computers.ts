import { scenario } from '@kestack/workbench/scenario';
import {
  addTodos,
  approve,
  connected,
  openTab,
  see,
  todos,
  writeTodo,
  words,
} from './shared/index.ts';

export default scenario('Two Computers', async (run) => {
  const { page } = await connected(run);
  await run.step('Add Todos to the first, and write one', async () => {
    await addTodos(page);
    await writeTodo(page, 'Water the plants');
  });
  const second = await run.start('connect/launcher');
  await run.step('Connect a second Computer', async () => {
    await approve(page, second);
    await see(words(page, '2 Computers online'));
  });
  await run.step('The second goes offline', async () => {
    await run.stop(second);
    await see(words(page, '1 of 2 Computers online'));
  });
  await run.step('The first still works', async () => {
    await openTab(page, 'Todos');
    await see(todos(page).getByText('Water the plants'));
    await writeTodo(page, 'Feed the cat');
  });
  await run.step('The second comes back by itself', async () => {
    await openTab(page, 'Computers');
    await see(words(page, '1 of 2 Computers online'));
    await run.start(second);
    await see(words(page, '2 Computers online'));
  });
});
