import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import type { Network } from '../shared/index.ts';
import {
  addTodo,
  addTodos,
  connected,
  breakableNetwork,
  onPhone,
  openTab,
  see,
  seeAtOnce,
  titles,
  todo,
  until,
  writeTodo,
} from '../shared/index.ts';

export default scenario(
  'The phone loses its connection, and catches up by itself',
  async (run) => {
    const here = await connected(run);
    const { page: laptop } = here;
    let network: Network | undefined;
    const phone = await onPhone(run, here, async (page) => {
      network = await breakableNetwork(page);
    });
    await run.step('See the same Todos on both', async () => {
      await addTodos(laptop);
      await openTab(phone, 'Todos');
      await writeTodo(laptop, 'Water the plants');
      await see(todo(phone, 'Water the plants'));
    });
    await run.step(
      'The phone goes offline, keeps its Todos, and promises nothing',
      async () => {
        await network?.cut();
        await expect(addTodo(phone)).toBeDisabled({ timeout: 10_000 });
        await see(todo(phone, 'Water the plants'));
        await expect(todo(phone, 'Water the plants')).toBeDisabled();
      },
    );
    await run.step('The laptop goes on without it', async () => {
      await writeTodo(laptop, 'Feed the cat');
      await todo(laptop, 'Water the plants').click();
      await expect(todo(phone, 'Feed the cat')).toHaveCount(0);
    });
    await run.step('The phone is back, and has all of it', async () => {
      await network?.mend();
      await see(todo(phone, 'Feed the cat'));
      await expect(todo(phone, 'Water the plants')).toBeChecked();
    });
    await run.step('It comes and goes three more times', async () => {
      for (const round of [1, 2, 3]) {
        await network?.cut();
        await writeTodo(laptop, `Missed ${round}`);
        await network?.mend();
        await see(todo(phone, `Missed ${round}`));
      }
      await until(() => titles(phone)).toEqual(await titles(laptop));
    });
    await run.step('Both are live again', async () => {
      await expect(addTodo(phone)).toBeEnabled();
      await writeTodo(phone, 'Call the bank');
      await seeAtOnce(laptop, 'Call the bank');
    });
  },
);
