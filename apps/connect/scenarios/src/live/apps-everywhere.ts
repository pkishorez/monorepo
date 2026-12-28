import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  addTodos,
  connected,
  onPhone,
  openTab,
  removeTodos,
  see,
  seeNoTab,
  seeTab,
  writeTodo,
  todo,
} from '../shared/index.ts';

export default scenario(
  'An App you add or remove changes on every device',
  async (run) => {
    const here = await connected(run);
    const { page: laptop } = here;
    const phone = await onPhone(run, here);
    await run.step(
      'Add Todos on the laptop, and the phone has it',
      async () => {
        await see(phone.getByText('Your Apps go here'));
        await addTodos(laptop);
        await seeTab(phone, 'Todos');
        await openTab(phone, 'Todos');
        await writeTodo(laptop, 'Water the plants');
        await see(todo(phone, 'Water the plants'));
      },
    );
    await run.step('Remove it on the phone, and it leaves both', async () => {
      await removeTodos(phone);
      await seeNoTab(phone, 'Todos');
      await expect(laptop.locator('iframe[title=Todos]')).toHaveCount(0);
      await seeNoTab(laptop, 'Todos');
    });
  },
);
