import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  addWithCli,
  approveCli,
  gone,
  removeOnHomePage,
  see,
  newPerson,
  signIn,
  todos,
} from './shared/index.ts';

export default scenario(
  {
    name: 'Sign in on a CLI',
    about: 'Approve it from the browser, use it, then take it back.',
  },
  async (run) => {
    const ada = newPerson('ada');
    const [auth, server, website] = await run.start(
      'samples/auth',
      'samples/todos',
      'samples/website',
    );
    const page = await run.browser(website);
    const cli = await run.start('samples/cli');
    const add = (title: string) =>
      addWithCli(run, { auth, todos: server, cli }, title);

    await run.step('Approve the CLI from the website’s browser', async () => {
      await signIn(page, auth, { as: ada.as, to: website });
      await approveCli(page, cli, 'My laptop');
      await cli.printed(new RegExp(`Signed in as ${ada.email}`));
    });
    await run.step('Add a todo with it, and the website shows it', async () => {
      await see(page.getByText('Nothing to do'));
      expect(await add('Buy milk')).toContain('Added “Buy milk”');
      await see(todos(page).getByText('Buy milk'));
      await see(todos(page).getByText('Added with todos-cli'));
      await cli.printed(/Todos \(1\): Buy milk/);
    });
    await run.step('Remove it on the Home Page, and it is out', async () => {
      await removeOnHomePage(page, auth, 'Todos CLI', 'Sign out of Todos CLI');
      expect(await add('Too late')).toContain('It was not added');
      await cli.printed(/is not signed in here any more/);
      await page.reload();
      await see(todos(page).getByText('Buy milk'));
      await gone(todos(page).getByText('Too late'));
    });
  },
);
