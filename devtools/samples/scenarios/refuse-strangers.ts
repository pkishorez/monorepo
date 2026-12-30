import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  addressOf,
  addTodo,
  addWithPartner,
  button,
  connectPartner,
  gone,
  partOf,
  see,
  newPerson,
  signIn,
  todos,
} from './shared/index.ts';

export default scenario(
  {
    name: 'Refuse who is not listed',
    about: 'A page, an app and a call nobody allowed are all turned away.',
  },
  async (run) => {
    const ada = newPerson('ada');
    const [auth, server, , website, partner] = await run.start(
      'samples/auth',
      'samples/todos',
      'samples/notes',
      'samples/website',
      'samples-partner',
    );
    const page = await run.browser(website);
    const list = `${addressOf(server)}/todos`;

    const addFrom = () =>
      page.evaluate(async (url) => {
        try {
          const { status } = await fetch(url, {
            method: 'POST',
            credentials: 'include',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ title: `From ${location.host}` }),
          });
          return `answered ${status}`;
        } catch {
          return 'refused';
        }
      }, list);

    await run.step(
      'A page that is not our website can’t add a todo',
      async () => {
        await signIn(page, auth, { as: ada.as, to: website });
        await addTodo(page, 'Water the plants');
        expect(await addFrom()).toBe('answered 200');
        await see(todos(page).getByText('From website.'));
        await page.goto(addressOf(auth));
        expect(await addFrom()).toBe('refused');
        await page.goto(addressOf(website));
        await see(todos(page).getByText('Water the plants'));
        await gone(todos(page).getByText('From auth.'));
      },
    );
    await run.step(
      'An app nobody listed gets no code to sign in with',
      async () => {
        const ask = (app: string) =>
          fetch(new URL('/api/auth/device/code', addressOf(auth)), {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ client_id: app }),
          });
        expect((await ask('todos-cli')).status).toBe(200);
        const refused = await ask('some-other-cli');
        expect(refused.status).toBe(400);
        expect(await refused.text()).toContain('invalid_client');
      },
    );
    await run.step('Someone else’s app can’t make a private call', async () => {
      await page.goto(addressOf(partner));
      await connectPartner(page, 'Todos');
      await addWithPartner(page, 'Todos', 'From the partner');
      const part = partOf(page, 'Todos');
      await see(part.getByRole('listitem').getByText('From the partner'));
      await button(page, 'Remove every todo').click();
      await see(part.getByText('not open to someone else'));
      await page.goto(addressOf(website));
      await see(todos(page).getByText('From the partner'));
    });
  },
);
