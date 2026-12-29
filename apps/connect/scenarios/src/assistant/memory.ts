import { expect } from 'playwright/test';
import type { Page } from 'playwright-core';
import { scenario } from '@kestack/workbench/scenario';
import {
  ask,
  button,
  onPhone,
  openAssistant,
  see,
  seeSaid,
  setUpClaude,
  withPretendAgents,
} from '../shared/index.ts';

const SHORT = 'Always keep answers short.';
const MILES = 'Use miles.';
const METRIC = 'Use kilometres.';
const REMEMBER = `Use remember ${JSON.stringify({ text: SHORT })}`;
const RECALL = 'What do you remember?';

const openMemory = (page: Page) =>
  page.getByRole('tab', { name: 'Memory' }).click();

export default scenario('What it remembers', async (run) => {
  const apps = await withPretendAgents(run);
  const { page, computer } = apps;
  await run.step('Ask it to remember something', async () => {
    await setUpClaude(run, page, computer);
    await ask(page, REMEMBER);
    await see(page.getByText('Remembered for every chat', { exact: true }));
  });
  const phone = await onPhone(run, apps);
  await run.step('A new chat on the phone knows it', async () => {
    await openAssistant(phone);
    await ask(phone, RECALL);
    await seeSaid(phone, `I remember: ${SHORT}`);
  });
  await run.step('Still there after a restart', async () => {
    await run.stop(computer);
    await see(page.getByText(/ is away$/).first());
    await run.start(computer);
    await button(page, 'Close').last().click();
    await ask(page, RECALL);
    await seeSaid(page, `I remember: ${SHORT}`);
  });
  const remembered = (on: Page, text: string) =>
    on
      .getByRole('list', { name: 'Memory' })
      .getByRole('button', { name: text });
  await run.step(
    'Say another in Memory, and edit it on the phone',
    async () => {
      await button(page, 'Close').last().click();
      await openMemory(page);
      await page.getByLabel('What to remember').fill(MILES);
      await button(page, 'Remember').click();
      await phone.goBack();
      await openMemory(phone);
      await remembered(phone, MILES).click();
      await phone.getByLabel('Every new chat knows').fill(METRIC);
      await button(phone, 'Save').click();
      await see(remembered(page, METRIC));
      await expect(remembered(page, MILES)).toHaveCount(0);
    },
  );
  await run.step('Forget one, and undo', async () => {
    await remembered(page, SHORT).click();
    await button(page, 'Forget').click();
    await expect(remembered(page, SHORT)).toHaveCount(0);
    await button(page, 'Undo').first().click();
    await see(remembered(page, SHORT));
  });
  await run.step('Once forgotten, a new chat does not know it', async () => {
    for (const text of [SHORT, METRIC]) {
      await remembered(page, text).click();
      await button(page, 'Forget').click();
      await expect(remembered(page, text)).toHaveCount(0);
    }
    await page.getByRole('tab', { name: 'Chats' }).click();
    await ask(page, RECALL);
    await seeSaid(page, 'I remember: nothing');
  });
});
