import type { Page } from 'playwright-core';
import type { Run, Started } from '@kestack/workbench/scenario';
import { openTab } from './apps.ts';
import { button, see } from './page.ts';
import { signInToClaude } from './pretend-agents.ts';

const CLAUDE = 'ada@home.kestack.test';

const write = async (page: Page, field: string, text: string, send: string) => {
  await page.getByRole('textbox', { name: field }).fill(text);
  await button(page, send).click();
};

export const openAssistant = (page: Page) => openTab(page, 'Assistant');

export const setUpClaude = async (run: Run, page: Page, computer: Started) => {
  await openAssistant(page);
  await see(page.getByText(/^Claude isn’t signed in on /));
  await button(page, 'Set it up').click();
  await signInToClaude(run, computer, { email: CLAUDE });
  await button(page, 'Check again').click();
  await see(page.getByText(CLAUDE, { exact: true }));
  await openAssistant(page);
};

export const ask = (page: Page, text: string) =>
  write(page, 'Ask the Assistant', text, 'Start a chat');

export const answerWith = (page: Page, text: string) =>
  write(page, 'Reply', text, 'Send reply');

export const toUse = (tool: string, input: Record<string, unknown> = {}) =>
  `Use todos_${tool} ${JSON.stringify(input)}`;

export const chats = (page: Page) => page.getByRole('list', { name: 'Chats' });

export const openChat = (page: Page, title: string) =>
  chats(page)
    .getByRole('button', { name: new RegExp(`^${title}`) })
    .click();

export const seeSaid = (page: Page, text: string | RegExp) =>
  see(page.getByRole('log').getByText(text));

export const namesSaid = async (page: Page) =>
  /Say onComputer: one of (.+?), (.+?)\./
    .exec((await page.getByRole('log').textContent()) ?? '')
    ?.slice(1) ?? [];

export const toSchedule = (what: string, when: object) =>
  `Use schedule ${JSON.stringify({ what, ...when })}`;

const ENOUGH_TO_SAY_YES_MS = 15_000;

const MINUTE_MS = 60_000;

const two = (count: number) => `${count}`.padStart(2, '0');

export const soon = (headroomMs = ENOUGH_TO_SAY_YES_MS) => {
  const at = new Date(
    Math.ceil((Date.now() + headroomMs) / MINUTE_MS) * MINUTE_MS,
  );
  return {
    day: `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`,
    time: `${two(at.getHours())}:${two(at.getMinutes())}`,
  };
};
