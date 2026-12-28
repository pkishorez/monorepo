import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  button,
  foldersInHome,
  installClaude,
  onPhone,
  see,
  signInToClaude,
  uninstallClaude,
  until,
  withPretendAgents,
} from '../shared/index.ts';

const HOME = 'ada@home.kestack.test';
const WORK = 'ada@work.kestack.test';
const WORK_FOLDER = '.claude-work';

export default scenario('Set up two Claude accounts', async (run) => {
  const apps = await withPretendAgents(run);
  const { page, computer } = apps;
  const agents = page.getByRole('list', { name: /^Agents on / });
  const claude = agents.getByRole('button', { name: /^Claude\b(?! work)/ });
  const work = agents.getByRole('button', { name: /^Claude work/ });
  const close = page.getByRole('button', { name: 'Close' }).last();
  await run.step('Open the Computer, where Claude is signed out', async () => {
    await page.getByRole('heading', { level: 2 }).getByRole('button').click();
    await expect(claude).toContainText('Sign in needed');
  });
  await run.step('Sign in there, and check again', async () => {
    await claude.click();
    await see(page.getByText('claude auth login', { exact: true }));
    await signInToClaude(run, computer, { email: HOME });
    await button(page, 'Check again').click();
    await see(page.getByText(HOME, { exact: true }));
    await close.click();
    await expect(claude).toContainText(HOME);
  });
  await run.step('Add another account, by its folder', async () => {
    await signInToClaude(run, computer, { email: WORK, folder: WORK_FOLDER });
    await page.getByRole('button', { name: 'Add an agent' }).click();
    const home = page.getByRole('option', { name: /^\.claude-work/ });
    await see(home);
    await home.click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(work).toContainText(WORK);
  });
  await run.step('Use it first, with a model of its own', async () => {
    await work.click();
    await page.getByRole('switch', { name: 'Use this one first' }).click();
    await page.getByRole('button', { name: /^Model, / }).click();
    await page.getByRole('radio', { name: 'Opus' }).click();
    await button(page, 'Done').click();
    await see(page.getByRole('button', { name: 'Model, Opus' }));
    await close.click();
    await expect(work).toContainText('Used first');
  });
  await run.step('A phone shows the same', async () => {
    const phone = await onPhone(run, apps);
    await phone.getByRole('heading', { level: 2 }).getByRole('button').click();
    await see(phone.getByText(WORK));
    await see(phone.getByText('Used first'));
  });
  await run.step('Remove it, and undo', async () => {
    await work.click();
    await button(page, 'Remove from Connect').click();
    await see(page.getByText('Claude work is removed.').last());
    await expect(work).toHaveCount(0);
    expect(await foldersInHome(run, computer)).toContain(WORK_FOLDER);
    await button(page, 'Undo').last().click();
    await expect(work).toContainText('Used first');
  });
  await run.step('Connect starts again, and knows them', async () => {
    await run.stop(computer);
    await see(page.getByText('This is what it said last.', { exact: false }));
    await expect(work).toContainText(WORK);
    await run.start(computer);
    await see(page.getByRole('button', { name: 'Add an agent' }));
    await expect(work).toContainText('Used first');
  });
  await run.step('Claude is uninstalled, and installed again', async () => {
    await uninstallClaude(run, computer);
    await claude.click();
    await button(page, 'Check again').click();
    await see(page.getByRole('heading', { name: /^Install Claude on / }));
    await installClaude(run, computer);
    await until(async () => {
      await button(page, 'Check again').click();
      return page.getByText(HOME, { exact: true }).count();
    }).toBe(1);
  });
});
