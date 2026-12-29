import { scenario } from '@kestack/workbench/scenario';
import {
  addTodos,
  connected,
  keptIn,
  onPhone,
  openTab,
  removeTodos,
  savedOn,
  see,
  seeNoTab,
  seeTab,
  todo,
  until,
  writeTodo,
} from '../shared/index.ts';

const AT_ONCE = { timeout: 2_000 };

export default scenario(
  'A removed App leaves nothing on your devices',
  async (run) => {
    const here = await connected(run);
    const { page: laptop, person, computer, cloudUi } = here;
    const phone = await onPhone(run, here);
    const second = await laptop.context().newPage();
    const places = `account/${person.account}/app/todos`;
    const kept = (page: typeof phone) => () => keptIn(page, places);
    await run.step(
      'Open Todos on the laptop, in two tabs, and on the phone',
      async () => {
        await addTodos(laptop);
        await writeTodo(laptop, 'Water the plants');
        await savedOn(run, computer, 'Water the plants');
        await second.goto(cloudUi.address ?? '');
        for (const page of [second, phone]) {
          await openTab(page, 'Todos');
          await see(todo(page, 'Water the plants'));
        }
        await until(kept(laptop)).not.toEqual([]);
        await until(kept(phone)).not.toEqual([]);
      },
    );
    await run.step(
      'Remove it, and both devices forget it at once',
      async () => {
        await removeTodos(laptop);
        await until(kept(laptop), AT_ONCE).toEqual([]);
        await until(kept(phone), AT_ONCE).toEqual([]);
      },
    );
    await run.step('It stays gone after a reload', async () => {
      await Promise.all([laptop.reload(), phone.reload()]);
      await seeTab(laptop, 'Assistant');
      await seeNoTab(laptop, 'Todos');
      await until(kept(laptop)).toEqual([]);
      await until(kept(phone)).toEqual([]);
    });
    await run.step(
      'Add it again, and the Computer still has the todo',
      async () => {
        await addTodos(laptop);
        await see(todo(laptop, 'Water the plants'));
      },
    );
  },
);
