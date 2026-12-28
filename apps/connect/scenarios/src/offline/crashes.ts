import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  addTodo,
  addTodos,
  connected,
  crash,
  onPhone,
  openTab,
  savedOn,
  see,
  seeAtOnce,
  todo,
  writeTodo,
} from '../shared/index.ts';

const BACK = { timeout: 60_000 };

export default scenario(
  'Todos crashes, then Connect does, and both start again',
  async (run) => {
    const here = await connected(run);
    const { page: laptop, computer } = here;
    const phone = await onPhone(run, here);
    const isLiveWith = async (title: string) => {
      await expect(addTodo(laptop)).toBeEnabled(BACK);
      await expect(addTodo(phone)).toBeEnabled(BACK);
      await writeTodo(laptop, title);
      await seeAtOnce(phone, title);
      await savedOn(run, computer, title);
    };
    await run.step('See the same Todos on both', async () => {
      await addTodos(laptop);
      await openTab(phone, 'Todos');
      await isLiveWith('Water the plants');
    });
    await run.step('Todos is killed on the Computer', async () => {
      await crash(run, computer, 'Todos');
      await expect(addTodo(laptop)).toBeDisabled();
      await see(todo(laptop, 'Water the plants'));
    });
    await run.step('It starts again, with every todo', async () => {
      await isLiveWith('Feed the cat');
      await see(todo(phone, 'Water the plants'));
    });
    await run.step('Connect is killed too', async () => {
      await crash(run, computer, 'Connect');
      await expect(addTodo(laptop)).toBeDisabled();
      await see(todo(laptop, 'Feed the cat'));
    });
    await run.step('It starts again, with every todo', async () => {
      await isLiveWith('Call the bank');
      await see(todo(phone, 'Water the plants'));
      await see(todo(phone, 'Feed the cat'));
    });
  },
);
