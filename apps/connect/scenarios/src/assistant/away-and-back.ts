import { expect } from 'playwright/test';
import type { Page } from 'playwright-core';
import { scenario } from '@kestack/workbench/scenario';
import {
  answerWith,
  ask,
  breakableNetwork,
  button,
  crash,
  cutOff,
  onPhone,
  openAssistant,
  openChat,
  see,
  seeSaid,
  setUpClaude,
  withPretendAgents,
} from '../shared/index.ts';
import type { Network } from '../shared/index.ts';

const FIRST = 'Plan my week';
const HALFWAY = '1, 2, 3, 4, 5, 6';
const END = '39, 40';
const SLOW = { timeout: 60_000 };

const canSend = (page: Page) =>
  expect(button(page, 'Send reply')).toBeEnabled(SLOW);

export default scenario('Things go away while it works', async (run) => {
  const here = await withPretendAgents(run);
  const { page, computer, cloud } = here;
  const said = page.getByRole('log');
  const away = page.getByText(/ is away$/).first();
  await run.step('A chat, open on both', async () => {
    await setUpClaude(run, page, computer);
    await ask(page, FIRST);
    await seeSaid(page, `You said: ${FIRST}`);
  });
  const networks: Array<Network> = [];
  const phone = await onPhone(run, here, async (page) => {
    networks.push(await breakableNetwork(page));
  });
  await run.step(
    'The phone loses its network, and the work goes on',
    async () => {
      await openAssistant(phone);
      await openChat(phone, FIRST);
      await answerWith(phone, 'Count to 40');
      await seeSaid(phone, HALFWAY);
      for (const { cut } of networks) await cut();
      await expect(said.getByText(END)).toBeVisible(SLOW);
      await expect(phone.getByRole('log').getByText(END)).toHaveCount(0);
    },
  );
  await run.step('It is back, and has the rest with no reload', async () => {
    for (const { mend } of networks) await mend();
    await expect(phone.getByRole('log').getByText(END)).toBeVisible(SLOW);
    await canSend(phone);
  });
  await run.step('With no Cloud, a chat goes on', async () => {
    const { mend } = await cutOff(page, cloud);
    await answerWith(page, 'Hello without Cloud');
    await seeSaid(page, 'You said: Hello without Cloud');
    await mend();
  });
  await run.step(
    'The Computer is off: a reload still has the chat, to read',
    async () => {
      await run.stop(computer);
      await see(away);
      await page.reload();
      await openAssistant(page);
      await openChat(page, FIRST);
      await seeSaid(page, `You said: ${FIRST}`);
      await see(away);
      await expect(page.getByLabel('Reply', { exact: true })).toBeEditable();
      await expect(
        page.getByRole('button', { name: / is away$/ }).last(),
      ).toBeDisabled();
    },
  );
  await run.step('It is on again, and the chat goes on', async () => {
    await run.start(computer);
    await canSend(page);
    await answerWith(page, 'What did I say first?');
    await seeSaid(page, `You began with “${FIRST}”.`);
  });
  await run.step('It crashes at once after being asked, twice', async () => {
    for (const each of ['One more', 'And another']) {
      await answerWith(page, each);
      await crash(run, computer, 'Connect');
      await canSend(page);
      await expect(said.getByText(each, { exact: true })).toHaveCount(1);
    }
    await answerWith(page, 'Still there?');
    await seeSaid(page, 'You said: Still there?');
  });
});
