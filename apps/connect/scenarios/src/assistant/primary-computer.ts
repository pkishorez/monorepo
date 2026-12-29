import { expect } from 'playwright/test';
import type { Page } from 'playwright-core';
import { scenario } from '@kestack/workbench/scenario';
import {
  approve,
  ask,
  chats,
  onPhone,
  openAssistant,
  openTab,
  see,
  seeCount,
  seeNone,
  seeSaid,
  setUpClaude,
  withPretendAgents,
} from '../shared/index.ts';

const ON_FIRST = 'Water the plants';
const ON_SECOND = 'Feed the cat';
const EMPTY = 'What can I do for you?';

const title = (page: Page) =>
  page.getByRole('button', { name: /^Assistant, on / });

const switchToTheOther = async (page: Page) => {
  await title(page).click();
  await page
    .getByRole('dialog')
    .locator('button[aria-pressed="false"]')
    .click();
  await seeNone(page.getByRole('dialog'));
};

const close = (page: Page) =>
  page.getByRole('button', { name: 'Close' }).last().click();

export default scenario('The Computer the Assistant opens on', async (run) => {
  const apps = await withPretendAgents(run);
  const { page, computer: first } = apps;
  const second = await run.start('connect/launcher-with-pretend-agents');
  await run.step('Connect a second Computer', async () => {
    await approve(page, second);
    await seeCount(page.getByRole('heading', { level: 2 }), 2);
  });
  await run.step('A chat is on the first one', async () => {
    await setUpClaude(run, page, first);
    await ask(page, ON_FIRST);
    await seeSaid(page, `You said: ${ON_FIRST}`);
    await close(page);
  });
  await run.step('The other one has chats of its own', async () => {
    await switchToTheOther(page);
    await see(page.getByText(EMPTY));
    await setUpClaude(run, page, second);
    await ask(page, ON_SECOND);
    await seeSaid(page, `You said: ${ON_SECOND}`);
    await close(page);
    await expect(chats(page)).not.toContainText(ON_FIRST);
  });
  await run.step('Always open on that one', async () => {
    await title(page).click();
    await page.getByRole('button', { name: /^Always open on / }).click();
    await see(page.getByRole('button', { name: /^Always opens on / }));
    await close(page);
    await expect(chats(page)).toContainText(ON_SECOND);
  });
  const phone = await onPhone(run, apps);
  await run.step('A phone opens there too', async () => {
    await openAssistant(phone);
    await expect(chats(phone)).toContainText(ON_SECOND);
    await expect(chats(phone)).not.toContainText(ON_FIRST);
  });
  await run.step('That one goes away, and the other still works', async () => {
    await run.stop(second);
    await see(phone.getByText(/ is away$/).first());
    await expect(
      phone.getByRole('textbox', { name: 'Ask the Assistant' }),
    ).toBeEditable();
    await expect(
      phone.getByRole('button', { name: / is away$/ }),
    ).toBeDisabled();
    await expect(chats(phone)).toContainText(ON_SECOND);
    await switchToTheOther(phone);
    await expect(chats(phone)).toContainText(ON_FIRST);
    await ask(phone, 'Still there?');
    await seeSaid(phone, 'You said: Still there?');
  });
  await run.step('It comes back, and the Assistant opens there', async () => {
    await run.start(second);
    await openTab(page, 'Computers');
    await page.reload();
    await openAssistant(page);
    await expect(chats(page)).toContainText(ON_SECOND);
    await ask(page, 'Welcome back');
    await seeSaid(page, 'You said: Welcome back');
  });
});
