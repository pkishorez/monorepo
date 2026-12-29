import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  addTodos,
  connected,
  onPhone,
  openTab,
  seeAtOnce,
  titles,
  todo,
  todos,
  until,
  writeTodo,
} from '../shared/index.ts';

const ROUNDS = [1, 2, 3, 4, 5];

export default scenario(
  'What you do on the laptop shows on the phone',
  async (run) => {
    const here = await connected(run);
    const { page: laptop } = here;
    const phone = await onPhone(run, here);
    await run.step('Open Todos on both', async () => {
      await addTodos(laptop);
      await openTab(phone, 'Todos');
    });
    await run.step('Write on the laptop, and the phone has it', async () => {
      await writeTodo(laptop, 'Water the plants');
      await seeAtOnce(phone, 'Water the plants');
    });
    await run.step('Write on the phone, and the laptop has it', async () => {
      await writeTodo(phone, 'Feed the cat');
      await seeAtOnce(laptop, 'Feed the cat');
    });
    await run.step('Tick it on the laptop, and delete the other', async () => {
      await todo(laptop, 'Feed the cat').click();
      await expect(todo(phone, 'Feed the cat')).toBeChecked({ timeout: 3_000 });
      await todos(phone)
        .getByRole('button', { name: 'Delete Water the plants' })
        .click();
      await todos(phone)
        .getByRole('button', { name: 'Delete', exact: true })
        .click();
      await expect(todo(laptop, 'Water the plants')).toHaveCount(0, {
        timeout: 3_000,
      });
    });
    await run.step('Write on both at the same time', async () => {
      const write = async (page: typeof phone, who: string) => {
        for (const round of ROUNDS) await writeTodo(page, `${who} ${round}`);
      };
      await Promise.all([write(laptop, 'Laptop'), write(phone, 'Phone')]);
      await until(async () => (await titles(phone)).length).toBe(11);
      await until(() => titles(laptop)).toEqual(await titles(phone));
    });
  },
);
