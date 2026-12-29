import { expect } from 'playwright/test';
import type { Page } from 'playwright-core';
import { scenario } from '@kestack/workbench/scenario';
import {
  addTodos,
  answerWith,
  approve,
  ask,
  button,
  namesSaid,
  onPhone,
  openAssistant,
  openChat,
  openTab,
  see,
  seeCount,
  seeNone,
  setUpClaude,
  todo,
  todos,
  toUse,
  until,
  withPretendAgents,
  writeTodo,
} from '../shared/index.ts';

const MILK = 'Buy milk';
const BREAD = 'Bake bread';
const CAT = 'Feed the cat';
const GONE = 'This todo isn’t there any more.';
const LOW = { width: 390, height: 420 };

const said = (page: Page) => page.getByRole('log');

const card = (page: Page, title: string) =>
  said(page)
    .getByRole('group', { name: 'From Todos' })
    .getByRole('button', { name: title })
    .last();

const barIsBack = async (phone: Page) => {
  const app = await phone.locator('iframe[title="Todos"]').boundingBox();
  const bar = await phone
    .getByRole('navigation', { name: 'Connect' })
    .boundingBox();
  return app !== null && bar !== null && app.y + app.height <= bar.y;
};

const seeOpened = async (page: Page, title: string) => {
  await expect(todo(page, title)).toBeInViewport({ ratio: 1 });
  await expect(todos(page).locator('[aria-current="true"]')).toContainText(
    title,
  );
};

const add = (todoId: string, title: string) =>
  toUse('add_todo', { todoId, title });

const show = (...todoIds: ReadonlyArray<string>) =>
  toUse('show_todos', { todoIds });

export default scenario('Cards that open the thing', async (run) => {
  const apps = await withPretendAgents(run);
  const { page, computer: first } = apps;
  await run.step('A list too long for the screen', async () => {
    await addTodos(page);
    for (const each of ['One', 'Two', 'Three', 'Four', 'Five', 'Six'])
      await writeTodo(page, each);
    await setUpClaude(run, page, first);
  });
  await run.step('Two of them show as cards', async () => {
    await ask(page, add('milk', MILK));
    await answerWith(page, add('bread', BREAD));
    await answerWith(page, show('milk', 'bread', 'never'));
    await see(card(page, MILK));
    await see(card(page, BREAD));
  });
  const phone = await onPhone(run, apps);
  const usual = phone.viewportSize();
  await run.step('On the phone, one opens where it is', async () => {
    await phone.setViewportSize(LOW);
    await openAssistant(phone);
    await openChat(phone, 'Use todos_add_todo');
    await card(phone, BREAD).click();
    await until(() => barIsBack(phone)).toBe(true);
    await seeOpened(phone, BREAD);
    if (usual !== null) await phone.setViewportSize(usual);
  });
  await run.step('The Assistant’s tab is that chat again', async () => {
    await openAssistant(phone);
    await see(card(phone, BREAD));
    await expect(todo(phone, BREAD)).toBeHidden();
  });
  await run.step('The tab itself shows the whole list', async () => {
    await card(phone, BREAD).click();
    await openTab(phone, 'Todos');
    await see(todo(phone, BREAD));
    await expect(todos(phone).locator('[aria-current="true"]')).toHaveCount(0);
    await openAssistant(phone);
  });
  await run.step('Deleted since, and it says so', async () => {
    await card(page, BREAD).click();
    await seeOpened(page, BREAD);
    await todos(page)
      .getByRole('button', { name: `Delete ${BREAD}` })
      .click();
    await todos(page)
      .getByRole('button', { name: 'Delete', exact: true })
      .click();
    await see(todo(page, MILK));
    await seeNone(todos(page).getByText(GONE));
    await card(phone, BREAD).click();
    await see(todos(phone).getByText(GONE));
    await openAssistant(phone);
    await see(card(phone, MILK));
  });
  const second = await run.start('connect/launcher-with-pretend-agents');
  await run.step('One on another Computer says where', async () => {
    await openTab(page, 'Computers');
    await approve(page, second);
    await seeCount(page.getByRole('heading', { level: 2 }), 2);
    await page
      .getByRole('region')
      .filter({ hasNot: page.getByRole('button', { name: /^Todos on / }) })
      .getByRole('button', { name: 'Add an App to' })
      .click();
    await button(page, 'Add Todos').click();
    await seeNone(page.getByRole('dialog'));
    await seeCount(page.getByRole('button', { name: /^Todos on / }), 2);
    await openAssistant(page);
    await openChat(page, 'Use todos_add_todo');
    await answerWith(page, add('cat', CAT));
    await until(async () => (await namesSaid(page)).length).toBe(2);
    const [, there = ''] = await namesSaid(page);
    await answerWith(
      page,
      toUse('add_todo', { todoId: 'cat', title: CAT, onComputer: there }),
    );
    await answerWith(
      page,
      toUse('show_todos', { todoIds: ['cat'], onComputer: there }),
    );
    await see(card(page, CAT));
    await see(said(page).getByText(/^On /));
  });
  await run.step('While that is away, it says so', async () => {
    await run.stop(second);
    await card(page, CAT).click();
    await see(todos(page).getByText(/^This todo shows once .+ is back\.$/));
  });
  await run.step('It comes back, and there it is', async () => {
    await run.start(second);
    await see(todo(page, CAT));
    await seeOpened(page, CAT);
  });
});
