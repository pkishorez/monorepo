import { expect } from 'playwright/test';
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
const REMEMBER = `Use remember ${JSON.stringify({ text: SHORT })}`;
const RECALL = 'What do you remember?';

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
  await run.step('Forget it, and undo', async () => {
    await button(page, 'Close').last().click();
    await button(page, 'What it remembers').click();
    await button(page, `Forget “${SHORT}”`).click();
    await expect(button(page, `Forget “${SHORT}”`)).toHaveCount(0);
    await button(page, 'Undo').first().click();
    await see(button(page, `Forget “${SHORT}”`));
  });
  await run.step('Once forgotten, a new chat does not know it', async () => {
    await button(page, `Forget “${SHORT}”`).click();
    await button(page, 'Done').click();
    await ask(page, RECALL);
    await seeSaid(page, 'I remember: nothing');
  });
});
