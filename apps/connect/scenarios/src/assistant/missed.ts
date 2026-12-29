import { expect } from 'playwright/test';
import type { Page } from 'playwright-core';
import { scenario } from '@kestack/workbench/scenario';
import {
  answerWith,
  ask,
  button,
  crash,
  see,
  seeSaid,
  setUpClaude,
  soon,
  toSchedule,
  until,
  withPretendAgents,
} from '../shared/index.ts';

const MAIL = 'Look at my mail';
const COUNT = 'Count to 300';
const LONGEST = { timeout: 120_000 };

const said = (page: Page, text: string) =>
  page.getByRole('log').getByText(text, { exact: true }).count();

const untilPast = ({ day, time }: ReturnType<typeof soon>) =>
  until(
    () => Date.now() > new Date(`${day}T${time}:01`).getTime(),
    LONGEST,
  ).toBe(true);

export default scenario('Missed, or cut short', async (run) => {
  const { page, computer } = await withPretendAgents(run);
  await run.step('Something is scheduled for soon', async () => {
    await setUpClaude(run, page, computer);
  });
  await run.step(
    'Missed while off, it is done once, on the way back',
    async () => {
      const when = soon();
      await ask(page, toSchedule(MAIL, when));
      await button(page, 'Schedule it').click();
      await see(button(page, 'Change'));
      await run.stop(computer);
      await untilPast(when);
      await run.start(computer);
      await until(() => said(page, `You said: ${MAIL}`), LONGEST).toBe(1);
    },
  );
  await run.step('Another restart does not do it again', async () => {
    await run.stop(computer);
    await see(page.getByText(/ is away$/).first());
    await run.start(computer);
    await expect(button(page, 'Send reply')).toBeEnabled(LONGEST);
    await answerWith(page, 'Hello again');
    await seeSaid(page, 'You said: Hello again');
    expect(await said(page, `You said: ${MAIL}`)).toBe(1);
  });
  await run.step(
    'A crash halfway says so, and it is not started twice',
    async () => {
      await answerWith(page, toSchedule(COUNT, soon()));
      await button(page, 'Schedule it').click();
      await until(
        () => page.getByRole('log').getByText('1, 2, 3, 4').count(),
        LONGEST,
      ).toBe(1);
      await crash(run, computer, 'Connect');
      await seeSaid(page, 'Connect restarted before this was done.');
      await expect(button(page, 'Send reply')).toBeEnabled(LONGEST);
      await answerWith(page, 'Still there?');
      await seeSaid(page, 'You said: Still there?');
      expect(
        await page.getByRole('log').getByText('1, 2, 3, 4').count(),
      ).toBeLessThanOrEqual(1);
    },
  );
});
