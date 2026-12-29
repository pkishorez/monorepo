import { expect } from 'playwright/test';
import type { Page } from 'playwright-core';
import { scenario } from '@kestack/workbench/scenario';
import {
  addTodos,
  answerWith,
  approve,
  ask,
  button,
  openAssistant,
  openTab,
  see,
  seeSaid,
  setUpClaude,
  toUse,
  until,
  withPretendAgents,
} from '../shared/index.ts';

const HERE = 'Water the plants';
const THERE = 'Feed the cat';
const DELETE_IT = `Delete “${THERE}”?`;

const said = (page: Page) => page.getByRole('log');

const namesSaid = async (page: Page) =>
  /Say onComputer: one of (.+?), (.+?)\./
    .exec((await said(page).textContent()) ?? '')
    ?.slice(1) ?? [];

const list = (onComputer?: string) =>
  toUse('list_todos', onComputer === undefined ? {} : { onComputer });

const seeTimes = (page: Page, text: string, times: number) =>
  until(() => said(page).getByText(text).count()).toBe(times);

export default scenario('Apps on several Computers', async (run) => {
  const { page, computer: first } = await withPretendAgents(run);
  const second = await run.start('connect/launcher-with-pretend-agents');
  await run.step('Todos is on two Computers', async () => {
    await approve(page, second);
    await expect(page.getByRole('heading', { level: 2 })).toHaveCount(2);
    await addTodos(page, 0);
    await openTab(page, 'Computers');
    await addTodos(page, 1);
    await openTab(page, 'Computers');
    await setUpClaude(run, page, first);
  });
  const [here = '', there = ''] = await run.step(
    'It has to say which one it means',
    async () => {
      await ask(page, toUse('add_todo', { title: 'Nowhere' }));
      await until(async () => (await namesSaid(page)).length).toBe(2);
      return namesSaid(page);
    },
  );
  await run.step('Add one here, and one on the other', async () => {
    await answerWith(
      page,
      toUse('add_todo', { todoId: 'plants', title: HERE, onComputer: here }),
    );
    await seeSaid(page, `"title":"${HERE}","done":false`);
    await answerWith(
      page,
      toUse('add_todo', { todoId: 'cat', title: THERE, onComputer: there }),
    );
    await seeSaid(page, `"title":"${THERE}","done":false`);
  });
  await run.step('Each keeps its own', async () => {
    await answerWith(page, list(here));
    await seeTimes(page, `"title":"${HERE}","done":false`, 2);
    await answerWith(page, list(there));
    await seeTimes(page, `"title":"${THERE}","done":false`, 2);
    await expect(said(page).getByText('"total":1')).toHaveCount(2);
  });
  await run.step('The other goes away, and it says so', async () => {
    await run.stop(second);
    await answerWith(page, list(there));
    await seeSaid(page, `${there} is away, so nothing was read or changed`);
    await answerWith(page, list(here));
    await seeTimes(page, '"total":1', 3);
  });
  await run.step('It comes back, and has kept its own', async () => {
    await run.start(second);
    await until(async () => {
      const before = await said(page).getByText('"total":1').count();
      await see(button(page, 'Send reply'));
      await answerWith(page, list(there));
      await see(button(page, 'Send reply'));
      return (await said(page).getByText('"total":1').count()) - before;
    }).toBe(1);
  });
  await run.step('A delete there names the Computer', async () => {
    await answerWith(
      page,
      toUse('delete_todo', {
        todoId: 'cat',
        askFirst: DELETE_IT,
        onComputer: there,
      }),
    );
    await see(page.getByText(`From Todos on ${there}`));
    await button(page, 'Delete').click();
    await answerWith(page, list(there));
    await seeSaid(page, '"total":0');
  });
  await run.step(
    'On one Computer only, there is nothing to choose',
    async () => {
      await openTab(page, 'Computers');
      await page
        .getByRole('button', { name: /^Todos on / })
        .first()
        .click();
      await page.getByRole('button', { name: /^Remove from / }).click();
      await openAssistant(page);
      await button(page, 'Close').last().click();
      await ask(page, list());
      await seeSaid(page, '"total":');
    },
  );
});
