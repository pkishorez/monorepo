import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  addButtons,
  addTodos,
  approve,
  connectAi,
  connected,
  openTab,
  seeAtOnce,
  until,
  writeTodo,
} from '../shared/index.ts';
import type { Ai } from '../shared/index.ts';

const CHANGE = 'Add, change and delete things in your Apps';
const ADD = 'todos_add_todo';
const LIST = 'todos_list_todos';

const TODOS_ON = /^Todos on /;

const computersFor = async (ai: Ai) => {
  const tool = (await ai.tools()).find(({ name }) => name === ADD);
  const which = tool?.inputSchema.properties?.['onComputer'] as
    | { readonly enum: ReadonlyArray<string> }
    | undefined;
  return which?.enum ?? [];
};

export default scenario('An AI uses your Apps', async (run) => {
  const { page, cloud } = await connected(run);
  await run.step('Add Todos, and write one', async () => {
    await addTodos(page);
    await writeTodo(page, 'Water the plants');
  });
  await run.step('An AI that may only see reads it', async () => {
    const ai = await connectAi(page, cloud, [CHANGE]);
    const names = (await ai.tools()).map(({ name }) => name);
    expect(names).toContain(LIST);
    expect(names).not.toContain(ADD);
    const listed = await ai.use(LIST, {});
    expect(JSON.stringify(listed)).toContain('Water the plants');
    await expect(ai.use(ADD, { title: 'Not allowed' })).rejects.toThrow();
  });
  const ai = await run.step('Allow it to change things too', () =>
    connectAi(page, cloud),
  );
  await run.step('What it adds shows here at once', async () => {
    await openTab(page, 'Todos');
    await ai.use(ADD, { title: 'Feed the cat' });
    await seeAtOnce(page, 'Feed the cat');
  });
  const second = await run.start('connect/launcher');
  await run.step('With a second Computer, it says which one', async () => {
    await openTab(page, 'Computers');
    await approve(page, second);
    const first = page
      .getByRole('region')
      .filter({ has: page.getByRole('button', { name: /^More for / }) })
      .first();
    await expect(addButtons(page)).toHaveCount(2);
    await expect(page.getByRole('button', { name: TODOS_ON })).toHaveCount(1);
    const has = await first.getByRole('button', { name: TODOS_ON }).count();
    await addTodos(page, has === 0 ? 0 : 1);
    await until(async () => (await computersFor(ai)).length).toBe(2);
    const [onComputer] = await computersFor(ai);
    await ai.use(ADD, { title: 'Call the vet', onComputer });
    await seeAtOnce(page, 'Call the vet');
  });
});
