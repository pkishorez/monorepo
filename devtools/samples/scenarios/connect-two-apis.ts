import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  addressOf,
  button,
  connectPartner,
  partOf,
  removeOnHomePage,
  see,
  signIn,
} from './shared/index.ts';

const TEN_MINUTES = 600;

export default scenario('Connect one app to two APIs', async (run) => {
  const [auth, todos, , partner] = await run.start(
    'samples/auth',
    'samples/todos',
    'samples/notes',
    'samples-partner',
  );
  const page = await run.browser(partner);

  await run.step(
    'Approve it for Todos, and Notes is still closed',
    async () => {
      await signIn(page, auth, { as: 'ada', to: auth });
      await page.goto(addressOf(partner));
      await connectPartner(page, 'Todos');
      await see(button(page, 'Connect Notes'));
    },
  );
  const { tokens } = JSON.parse(
    await readFile(join(await run.data(partner), 'todos.json'), 'utf8'),
  ) as {
    readonly tokens: {
      readonly access_token: string;
      readonly expires_in: number;
    };
  };
  const askWithToken = async (url: string) =>
    (
      await fetch(url, {
        headers: { authorization: `Bearer ${tokens.access_token}` },
      })
    ).status;

  await run.step('The token for Todos opens nothing at Notes', async () => {
    expect(await askWithToken(`${addressOf(todos)}/todos`)).toBe(200);
    const notes = addressOf(todos).replace('//todos.', '//notes.');
    expect(await askWithToken(`${notes}/mcp`)).toBe(401);
  });
  await run.step('Approve it for Notes, on its own', async () => {
    await connectPartner(page, 'Notes');
    await page.goto(addressOf(auth));
    await see(page.getByText('2 connections'));
  });
  await run.step('Remove it once, and both are over', async () => {
    await page.goto(addressOf(partner));
    await removeOnHomePage(page, auth, 'Partner', 'Remove Partner');
    for (const api of ['Todos', 'Notes']) {
      await button(page, `Renew access to ${api}`).click();
      await see(partOf(page, api).getByText('Access was removed'));
    }
    expect(tokens.expires_in).toBeLessThanOrEqual(TEN_MINUTES);
  });
});
