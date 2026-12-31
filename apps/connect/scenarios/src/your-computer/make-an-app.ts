import { existsSync } from 'node:fs';
import { scenario } from '@kestack/workbench/scenario';
import {
  button,
  changeCode,
  LAPTOP,
  see,
  signedIn,
  withAComputer,
  writeLocalApp,
} from '../shared/index.ts';

const VIEW = 'src/ui/view.tsx';
const BODY = 'export function Body(self: ViewPropsOf<typeof AppShape>) {';
const SERVER = 'src/app-server.ts';
const ENTITIES = 'const { notes } = appTable.entities;';
const CRASH = "if (Date.now() > 0) throw new Error('No more moods');";

export default scenario(
  {
    name: 'Add an App you made, change it, and take it off again',
    about:
      'An App written on the Computer is built and runs there, a mistake leaves the last good one in use, and its code outlives its removal.',
    after: withAComputer,
    isAlone: true,
  },
  async (run, { person, cloudUi, computer }) => {
    const folder = await writeLocalApp(run, computer, {
      id: 'moods',
      name: 'Moods',
    });
    const { page } = await signedIn(run, LAPTOP, cloudUi, person);
    const app = button(page, /^Moods on /);
    const add = button(page, 'Add Moods');
    const screen = page.frameLocator('iframe[title="Moods"]');
    const settings = async () => {
      await button(page, 'Computers').click();
      await app.click();
    };
    await run.step('It is listed, and not added', async () => {
      await see(page.getByText('Not added'));
      await see(add);
    });
    await run.step('Add it, and it is built and runs', async () => {
      await add.click();
      await see(app);
      await see(page.getByText('Running', { exact: true }));
    });
    await run.step('Open it, and write a note', async () => {
      await app.click();
      await button(page, 'Open').click();
      await screen.getByPlaceholder('Write a note').fill('A good day');
      await screen.getByRole('button', { name: 'Add', exact: true }).click();
      await see(screen.getByRole('button', { name: 'Delete A good day' }));
    });
    await run.step('A mistake in its code does not build', async () => {
      changeCode(folder, VIEW, 'export function Body', 'export function Body(');
      await settings();
      await button(page, 'Reload').click();
      await see(page.getByText('Build failed').first());
    });
    await run.step('Put right and changed, it shows the change', async () => {
      changeCode(folder, VIEW, 'export function Body(', 'export function Body');
      changeCode(folder, VIEW, 'Write a note', 'How was today?');
      await button(page, 'Reload').click();
      await button(page, 'Open').click();
      await see(screen.getByPlaceholder('How was today?'));
      await see(screen.getByRole('button', { name: 'Delete A good day' }));
    });
    await run.step('Its screen crashes, and Connect says so', async () => {
      changeCode(folder, VIEW, BODY, `${BODY}\n  ${CRASH}`);
      await settings();
      await button(page, 'Reload').click();
      await button(page, 'Open').click();
      await see(page.getByText('No more moods').first());
    });
    await run.step('Put right, it opens again', async () => {
      changeCode(folder, VIEW, CRASH, '');
      await button(page, 'Reload').click();
      await see(screen.getByPlaceholder('How was today?'));
    });
    await run.step('Its server crashes, and Connect says so', async () => {
      changeCode(folder, SERVER, ENTITIES, `${ENTITIES}\n${CRASH}`);
      await settings();
      await button(page, 'Reload').click();
      await see(page.getByText('No more moods').first());
    });
    await run.step('Remove it, and its code stays', async () => {
      await settings();
      await button(page, /^Remove from /).click();
      await see(add);
      if (!existsSync(folder)) throw new Error('Its folder is gone');
    });
  },
);
