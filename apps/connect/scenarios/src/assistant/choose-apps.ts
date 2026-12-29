import { expect } from 'playwright/test';
import type { Page } from 'playwright-core';
import { scenario } from '@kestack/workbench/scenario';
import {
  addTodos,
  answerWith,
  ask,
  button,
  crash,
  onPhone,
  openAssistant,
  openChat,
  openTab,
  see,
  seeAtOnce,
  seeSaid,
  setUpClaude,
  todo,
  toUse,
  withPretendAgents,
} from '../shared/index.ts';

const MILK = 'Buy milk';
const ADD = toUse('add_todo', { todoId: 'milk', title: MILK });
const LIST = toUse('list_todos');
const DELETE_IT = `Delete “${MILK}”?`;
const DELETE = toUse('delete_todo', { todoId: 'milk', askFirst: DELETE_IT });
const MAY_IT = 'Let this chat use Todos?';

const uses = (page: Page, what: string) =>
  page.getByRole('button', { name: new RegExp(`${what}$`) });

const chat = (page: Page) => uses(page, '^This chat uses Claude · .*').last();

const switchTodos = async (page: Page) => {
  await page.getByRole('switch', { name: 'Todos' }).click();
  await button(page, 'Done').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
};

const gone = (page: Page, asked: string) =>
  expect(page.getByText(asked, { exact: true })).toHaveCount(0);

export default scenario('Choose the Apps of a chat', async (run) => {
  const apps = await withPretendAgents(run);
  const { page, computer } = apps;
  await run.step('Add Todos, and sign in to Claude', async () => {
    await addTodos(page);
    await openTab(page, 'Computers');
    await setUpClaude(run, page, computer);
  });
  await run.step('What it adds is in Todos at once', async () => {
    await ask(page, ADD);
    await seeSaid(page, '"done":false');
    await openTab(page, 'Todos');
    await seeAtOnce(page, MILK);
    await openAssistant(page);
  });
  const phone = await onPhone(run, apps);
  await run.step('Switch Todos off for this chat, on both', async () => {
    await openAssistant(phone);
    await openChat(phone, 'Use todos_add_todo');
    await page.bringToFront();
    await chat(page).click();
    await switchTodos(page);
    await see(uses(phone, '^This chat uses Claude · no Apps'));
  });
  await run.step('It wants Todos, and the phone says not now', async () => {
    await answerWith(page, LIST);
    await see(page.getByText(MAY_IT));
    await button(phone, 'Not now').click();
    await seeSaid(page, 'The User keeps this chat from using todos.');
    await gone(page, MAY_IT);
  });
  await run.step('It asks again, and is allowed', async () => {
    await answerWith(page, LIST);
    await button(page, 'Allow').click();
    await seeSaid(page, '"total":1');
    await see(uses(phone, '^This chat uses Claude · Todos'));
  });
  await run.step('Before it deletes it asks, and Keep keeps it', async () => {
    await answerWith(page, DELETE);
    await see(phone.getByText(DELETE_IT, { exact: true }));
    await button(phone, 'Keep').click();
    await seeSaid(page, 'The User said no, so nothing was changed.');
    await openTab(page, 'Todos');
    await see(todo(page, MILK));
    await openAssistant(page);
  });
  await run.step('A reload while it asks loses nothing', async () => {
    await answerWith(page, DELETE);
    await see(page.getByText(DELETE_IT, { exact: true }));
    await page.reload();
    await openAssistant(page);
    await see(page.getByText('Waiting for your answer'));
    await openChat(page, 'Use todos_add_todo');
    await expect(page.getByText(DELETE_IT, { exact: true })).toBeInViewport();
  });
  await run.step('Connect crashes, and nothing is deleted', async () => {
    await crash(run, computer, 'Connect');
    await seeSaid(page, 'Connect restarted before this was done.');
    await gone(page, DELETE_IT);
    await openTab(page, 'Todos');
    await see(todo(page, MILK));
    await openAssistant(page);
  });
  await run.step('Asked once more, it is deleted', async () => {
    await answerWith(page, DELETE);
    await button(page, 'Delete').click();
    await gone(page, DELETE_IT);
    await openTab(page, 'Todos');
    await expect(todo(page, MILK)).toHaveCount(0);
    await openAssistant(page);
  });
  await run.step('A new chat can begin without Todos', async () => {
    await button(page, 'Close').last().click();
    await uses(page, '^A new chat uses Claude · Todos').click();
    await switchTodos(page);
    await ask(page, 'Hello');
    await seeSaid(page, 'You said: Hello');
    await see(uses(page, '^This chat uses Claude · no Apps'));
    await button(page, 'Close').last().click();
    await see(uses(page, '^A new chat uses Claude · Todos'));
  });
});
