import { expect } from 'playwright/test';
import type { Page } from 'playwright-core';
import { scenario } from '@kestack/workbench/scenario';
import {
  addTodos,
  answerWith,
  ask,
  button,
  onPhone,
  openAssistant,
  openChat,
  openTab,
  see,
  seeCount,
  seeNone,
  seeSaid,
  setUpClaude,
  soon,
  todo,
  toSchedule,
  toUse,
  until,
  withPretendAgents,
} from '../shared/index.ts';

const PLANTS = 'Water the plants';
const CATS = 'Feed the cats';
const REPORT = 'Write the weekly report';
const CHAT = 'Use schedule';
const LONGEST = { timeout: 120_000 };

const pick = async (page: Page, field: string, option: string) => {
  await page.getByRole('combobox', { name: field }).click();
  await page.getByRole('option', { name: option, exact: true }).click();
};

const scheduled = (page: Page) => page.getByRole('list', { name: 'Scheduled' });

const openScheduled = (page: Page) =>
  page.getByRole('tab', { name: 'Scheduled' }).click();

const back = (page: Page) => button(page, 'Close').last().click();

export default scenario('Do things by itself', async (run) => {
  const apps = await withPretendAgents(run);
  const { page, computer } = apps;
  await run.step('Add Todos, and sign in to Claude', async () => {
    await addTodos(page);
    await openTab(page, 'Computers');
    await setUpClaude(run, page, computer);
  });
  const phone = await onPhone(run, apps);
  await run.step('Nothing is scheduled before a yes', async () => {
    await page.bringToFront();
    await ask(page, toSchedule(REPORT, { days: ['Friday'], time: '17:00' }));
    await see(page.getByText('Schedule this?', { exact: true }));
    await openAssistant(phone);
    await openChat(phone, CHAT);
    await button(phone, 'No').click();
    await seeSaid(page, 'The User said no, so nothing was changed.');
  });
  await run.step('The phone says yes, at another time', async () => {
    await answerWith(
      page,
      toSchedule(REPORT, { days: ['Friday'], time: '17:00' }),
    );
    await button(phone, 'Another time').click();
    await pick(phone, 'Repeat', 'Weekdays');
    await pick(phone, 'Time', '16:30');
    await button(phone, 'Schedule it then').click();
    await see(page.getByText('Weekdays at 16:30', { exact: true }).last());
  });
  await run.step('Pause it on the laptop, and the phone shows it', async () => {
    await back(page);
    await openScheduled(page);
    await scheduled(page).getByRole('switch', { name: REPORT }).click();
    await see(scheduled(page).getByText('Paused · Weekdays at 16:30'));
    await expect(
      phone.getByRole('switch', { name: REPORT }).last(),
    ).not.toBeChecked();
    await page.reload();
    await openAssistant(page);
    await openScheduled(page);
    await see(scheduled(page).getByText('Paused · Weekdays at 16:30'));
  });
  await run.step('Remove it on the phone, and undo', async () => {
    await button(phone, 'Change').last().click();
    await button(phone, 'Remove').click();
    await seeNone(scheduled(page).getByText(REPORT));
    await button(phone, 'Undo').last().click();
    await see(scheduled(page).getByText(REPORT));
  });
  await run.step(
    'It adds a todo at its time, and keeps going after a chat is removed',
    async () => {
      const when = soon(20_000);
      await page.getByRole('tab', { name: 'Chats' }).click();
      await openChat(page, CHAT);
      await answerWith(
        page,
        toSchedule(toUse('add_todo', { title: PLANTS }), when),
      );
      await button(page, 'Schedule it').click();
      await see(button(page, 'Change').last());
      await back(page);
      await ask(page, toSchedule(toUse('add_todo', { title: CATS }), when));
      await button(page, 'Schedule it').click();
      await see(button(page, 'Change').last());
      await button(page, 'More for this chat').click();
      await page.getByRole('menuitem', { name: 'Remove' }).click();
      await see(page.getByText(/What it scheduled goes on\.$/).first());
      await openChat(page, CHAT);
      const log = page.getByRole('log');
      await until(() => log.getByText('"done":false').count(), LONGEST).toBe(1);
      await seeSaid(phone, '"done":false');
    },
  );
  await run.step('Once is once, and both todos are there', async () => {
    await openTab(page, 'Todos');
    await expect(todo(page, CATS)).toBeVisible(LONGEST);
    await see(todo(page, PLANTS));
    await openAssistant(page);
    await back(page);
    await openScheduled(page);
    await seeCount(scheduled(page).getByRole('switch'), 1);
  });
});
