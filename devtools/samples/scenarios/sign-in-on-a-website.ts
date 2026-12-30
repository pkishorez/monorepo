import { scenario } from '@kestack/workbench/scenario';
import {
  addTodo,
  button,
  gone,
  newPerson,
  pickInAccounts,
  see,
  signInAsSomeoneNew,
  todos,
} from './shared/index.ts';

export default scenario(
  {
    name: 'Sign in on a website',
    about: 'Two people share one browser, and never see each other’s todos.',
  },
  async (run) => {
    const [ada, ben] = [newPerson('ada'), newPerson('ben')];
    const [, , website] = await run.start(
      'samples/auth',
      'samples/todos',
      'samples/website',
    );
    const page = await run.browser(website);

    await run.step('Sign in as Ada, and add a todo', async () => {
      await see(page.getByText('Todos, one of the samples'));
      await button(page, 'Sign in').click();
      await signInAsSomeoneNew(page, ada.as);
      await addTodo(page, 'Water the plants');
    });
    await run.step('Add Ben beside Ada, who sees none of hers', async () => {
      await pickInAccounts(page, 'Add another account');
      await signInAsSomeoneNew(page, ben.as);
      await see(page.getByText('Nothing to do'));
      await addTodo(page, 'Call the bank');
    });
    await run.step('Switch back to Ada, and her todo is there', async () => {
      await pickInAccounts(page, `Switch to ${ada.email}`);
      await see(todos(page).getByText('Water the plants'));
      await gone(todos(page).getByText('Call the bank'));
    });
    await run.step('Remove all of hers', async () => {
      await button(page, 'Remove all').click();
      await button(page, 'Remove').click();
      await see(page.getByText('Nothing to do'));
    });
    await run.step('Sign Ada out, and Ben is still signed in', async () => {
      await pickInAccounts(page, `Sign out of ${ada.email}`);
      await see(todos(page).getByText('Call the bank'));
    });
    await run.step('Sign Ben out too', async () => {
      await pickInAccounts(page, `Sign out of ${ben.email}`);
      await see(page.getByText('Sign in to see your todos'));
      await gone(page.getByText('Call the bank'));
    });
  },
);
