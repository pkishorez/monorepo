import type { WebSocket } from 'playwright-core';
import { scenario } from '@kestack/workbench/scenario';
import {
  addTodo,
  addressOf,
  gone,
  pickInAccounts,
  see,
  newPerson,
  signIn,
  todos,
  until,
} from './shared/index.ts';

export default scenario(
  {
    name: 'Signing out ends the live connection',
    about: 'Sign out in one tab, and the other stops getting anything.',
  },
  async (run) => {
    const ada = newPerson('ada');
    const [auth, , website] = await run.start(
      'samples/auth',
      'samples/todos',
      'samples/website',
    );
    const page = await run.browser(website);
    const other = await page.context().newPage();
    const sockets: Array<WebSocket> = [];
    other.on('websocket', (socket) => {
      if (socket.url().endsWith('/live')) sockets.push(socket);
    });

    await run.step('Sign in, and see a new todo in two tabs', async () => {
      await signIn(page, auth, { as: ada.as, to: website });
      await see(page.getByText('Nothing to do'));
      await other.goto(addressOf(website));
      await see(other.getByText('Nothing to do'));
      await addTodo(page, 'Water the plants');
      await see(todos(other).getByText('Water the plants'));
    });
    const [adas] = sockets;
    await run.step('Sign out in one, and the other follows', async () => {
      await pickInAccounts(page, `Sign out of ${ada.email}`);
      await see(other.getByText('Sign in to see your todos'));
      await gone(other.getByText('Water the plants'));
    });
    await run.step('Ben signs in, on a connection of his own', async () => {
      await signIn(page, auth, { as: newPerson('ben').as, to: website });
      await see(other.getByText('Nothing to do'));
      await until(() => adas?.isClosed()).toBe(true);
      await addTodo(page, 'Call the bank');
      await see(todos(other).getByText('Call the bank'));
      await gone(other.getByText('Water the plants'));
    });
  },
);
