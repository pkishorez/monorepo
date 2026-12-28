import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  addTodos,
  connected,
  cutOff,
  onPhone,
  openTab,
  removeTodos,
  see,
  seeAtOnce,
  seeNoTab,
  todo,
  writeTodo,
} from '../shared/index.ts';

export default scenario(
  'Cloud goes away, and your devices still talk',
  async (run) => {
    const here = await connected(run);
    const { page: laptop, cloud } = here;
    const phone = await onPhone(run, here);
    await run.step('See the same Todos on both', async () => {
      await addTodos(laptop);
      await openTab(phone, 'Todos');
      await writeTodo(laptop, 'Water the plants');
      await see(todo(phone, 'Water the plants'));
    });
    const cuts = [await cutOff(laptop, cloud), await cutOff(phone, cloud)];
    await run.step('Write with no Cloud, and it is still live', async () => {
      await writeTodo(laptop, 'Feed the cat');
      await seeAtOnce(phone, 'Feed the cat');
      await writeTodo(phone, 'Call the bank');
      await seeAtOnce(laptop, 'Call the bank');
    });
    await run.step('Removing Todos is refused, and undone', async () => {
      await removeTodos(laptop);
      await see(laptop.getByRole('button', { name: /^Todos on / }));
      expect(cuts[0]?.refused).not.toEqual([]);
    });
    await run.step('Cloud is back, and it can be removed', async () => {
      for (const { mend } of cuts) await mend();
      await removeTodos(laptop);
      await seeNoTab(laptop, 'Todos');
      await seeNoTab(phone, 'Todos');
    });
  },
);
