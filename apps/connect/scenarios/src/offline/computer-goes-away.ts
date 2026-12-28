import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  addTodo,
  addTodos,
  connected,
  onPhone,
  openTab,
  savedOn,
  see,
  seeAtOnce,
  todo,
  writeTodo,
} from '../shared/index.ts';

export default scenario(
  'The Computer goes away, and comes back',
  async (run) => {
    const here = await connected(run);
    const { page: laptop, computer } = here;
    const phone = await onPhone(run, here);
    await run.step('See the same Todos on both', async () => {
      await addTodos(laptop);
      await openTab(phone, 'Todos');
      await writeTodo(laptop, 'Water the plants');
      await see(todo(phone, 'Water the plants'));
      await savedOn(run, computer, 'Water the plants');
    });
    await run.step(
      'It goes away: both keep what they show, and promise nothing',
      async () => {
        await run.stop(computer);
        for (const page of [laptop, phone]) {
          await expect(addTodo(page)).toBeDisabled({ timeout: 30_000 });
          await see(todo(page, 'Water the plants'));
        }
      },
    );
    await run.step('It is back, and nobody reloads anything', async () => {
      await run.start(computer);
      for (const page of [laptop, phone]) {
        await expect(addTodo(page)).toBeEnabled({ timeout: 60_000 });
        await see(todo(page, 'Water the plants'));
      }
    });
    await run.step('Both are live again', async () => {
      await writeTodo(phone, 'Feed the cat');
      await seeAtOnce(laptop, 'Feed the cat');
    });
  },
);
