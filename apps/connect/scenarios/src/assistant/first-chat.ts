import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  answerWith,
  ask,
  button,
  chats,
  onPhone,
  openAssistant,
  openChat,
  see,
  seeSaid,
  setUpClaude,
  withPretendAgents,
} from '../shared/index.ts';

const FIRST = 'Tidy my notes';
const HALFWAY = '1, 2, 3, 4, 5, 6';
const CUT_OFF = /Connect restarted before this was done\.|Claude Code exited/;
const WAITING = 'Waiting for your answer';

export default scenario('A first chat', async (run) => {
  const apps = await withPretendAgents(run);
  const { page, computer } = apps;
  const said = page.getByRole('log');
  const goBack = page.getByRole('button', { name: 'Close' });
  await run.step(
    'Claude is signed out, and one press leads there',
    async () => {
      await setUpClaude(run, page, computer);
      await see(page.getByText('What can I do for you?'));
    },
  );
  await run.step('Ask for something', async () => {
    await ask(page, FIRST);
    await seeSaid(page, `You said: ${FIRST}`);
  });
  await run.step('Go on, and it knows what was said', async () => {
    await answerWith(page, 'What did I say first?');
    await seeSaid(page, `You began with “${FIRST}”.`);
    await expect(
      said.getByText('What did I say first?', { exact: true }),
    ).toBeInViewport();
    await expect(button(page, 'Go to the latest message')).toHaveCount(0);
  });
  const phone = await onPhone(run, apps);
  await run.step('The same chat on a phone, live both ways', async () => {
    await openAssistant(phone);
    await openChat(phone, FIRST);
    await seeSaid(phone, `You began with “${FIRST}”.`);
    await answerWith(phone, 'Hello from the phone');
    await seeSaid(phone, 'You said: Hello from the phone');
    await seeSaid(page, 'You said: Hello from the phone');
  });
  await run.step('Reload halfway through a long reply', async () => {
    await answerWith(page, 'Count to 500');
    await seeSaid(page, HALFWAY);
    await page.reload();
    await openAssistant(page);
    await openChat(page, FIRST);
    await seeSaid(page, `${HALFWAY}, 7, 8, 9`);
  });
  await run.step('Stop it from the phone', async () => {
    await button(phone, 'Stop the Assistant').click();
    await seeSaid(phone, 'Stopped.');
    await seeSaid(page, 'Stopped.');
    await see(button(page, 'Send reply'));
  });
  await run.step('It asks something, and the phone answers', async () => {
    await answerWith(page, 'Ask me for a color');
    await see(page.getByText('Which color?'));
    await phone.getByRole('radio', { name: 'Red' }).click();
    await button(phone, 'Answer').click();
    await seeSaid(phone, 'You chose Red.');
    await seeSaid(page, 'You chose Red.');
    await expect(page.getByText(WAITING)).toHaveCount(0);
  });
  await run.step('Connect starts again halfway through a reply', async () => {
    await answerWith(page, 'Count to 400');
    await seeSaid(page, 'Count to 400');
    await expect(said.getByText(HALFWAY)).toHaveCount(2);
    await expect(button(page, 'Go to the latest message')).toHaveCount(0);
    await run.stop(computer);
    await see(page.getByText(/ is away$/).first());
    await run.start(computer);
    await seeSaid(page, CUT_OFF);
  });
  await run.step('The chat goes on where it was', async () => {
    await expect(button(page, 'Send reply')).toBeEnabled();
    await answerWith(page, 'What did I say first?');
    await expect(
      said.getByText(`You began with “${FIRST}”.`).last(),
    ).toBeInViewport();
  });
  await run.step('Remove it, and undo, on both', async () => {
    await goBack.last().click();
    await chats(page)
      .getByRole('button', { name: new RegExp(`^${FIRST}`) })
      .click({ button: 'right' });
    await page.getByRole('menuitem', { name: 'Remove' }).click();
    await see(page.getByText('What can I do for you?'));
    await see(phone.getByText(/^This chat isn’t on /));
    await button(page, 'Undo').click();
    await see(chats(page));
    await expect(phone.getByText(/^This chat isn’t on /)).toHaveCount(0);
    await see(phone.getByRole('log'));
  });
});
