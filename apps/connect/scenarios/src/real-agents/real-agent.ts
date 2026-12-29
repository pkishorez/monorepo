import { expect } from 'playwright/test';
import type { Page } from 'playwright-core';
import { scenario } from '@kestack/workbench/scenario';
import {
  addTodos,
  answerWith,
  ask,
  button,
  connected,
  openAssistant,
  openTab,
  see,
  todo,
} from '../shared/index.ts';

const WHAT = 'Water the plants';
const NPM = 'https://registry.npmjs.org/npm/latest';
const THINKS = { timeout: 120_000 };

const agents = (page: Page) =>
  page.getByRole('list', { name: /^Agents on / }).getByRole('button');

const useFirst = async (page: Page, kind: string) => {
  await openTab(page, 'Computers');
  await page.getByRole('heading', { level: 2 }).getByRole('button').click();
  const folder = new RegExp(`^\\.${kind.toLowerCase()}-`);
  await button(page, 'Add an agent').click();
  const dialog = page.getByRole('dialog');
  await see(dialog.getByRole('option').first());
  const own = dialog.getByRole('option', { name: folder }).first();
  const hasOwn = (await own.count()) > 0;
  if (hasOwn) await own.click();
  else await button(dialog.page(), 'Close').last().click();
  await expect(dialog).toHaveCount(0);
  await agents(page)
    .filter({ hasText: new RegExp(`^${kind}${hasOwn ? ' ' : ''}`) })
    .last()
    .click();
  const first = page.getByRole('switch', { name: 'Use this one first' });
  if (!(await first.isChecked())) await first.click();
};

export const realAgent = (kind: 'Claude' | 'Codex') =>
  scenario(`${kind}, for real`, async (run) => {
    const { page } = await connected(run);
    await run.step(`Add Todos, and use your own ${kind}`, async () => {
      await addTodos(page);
      await useFirst(page, kind);
      await openAssistant(page);
      await see(page.getByText('What can I do for you?'));
    });
    const card = page
      .getByRole('log')
      .getByRole('group', { name: 'From Todos' })
      .getByRole('button', { name: WHAT })
      .last();
    await run.step('It adds a todo, and shows it as a card', async () => {
      await ask(page, `Add “${WHAT}” to my todos, and show it to me.`);
      await expect(card).toBeVisible(THINKS);
      await expect(button(page, 'Send reply')).toBeVisible(THINKS);
    });
    await run.step('The card opens it in Todos', async () => {
      await card.click();
      await see(todo(page, WHAT));
      await openAssistant(page);
    });
    await run.step('It reads the internet', async () => {
      const { version } = (await (await fetch(NPM)).json()) as {
        readonly version: string;
      };
      await answerWith(
        page,
        `Which version does ${NPM} say now? Look it up, and answer with it.`,
      );
      await expect(page.getByRole('log').getByText(version).last()).toBeVisible(
        THINKS,
      );
      await expect(button(page, 'Send reply')).toBeVisible(THINKS);
    });
    await run.step('It asks before it deletes', async () => {
      await answerWith(page, 'I did it already. Delete that todo.');
      await expect(button(page, 'Delete')).toBeVisible(THINKS);
      await button(page, 'Delete').click();
      await expect(button(page, 'Send reply')).toBeVisible(THINKS);
      await openTab(page, 'Todos');
      await expect(todo(page, WHAT)).toHaveCount(0);
    });
  });
