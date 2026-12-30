import { expect } from 'playwright/test';
import { scenario } from '@kestack/workbench/scenario';
import {
  approve,
  chooseInAccounts,
  chooseInGoogle,
  connected,
  keptFor,
  keptForAnyone,
  LAPTOP,
  newPerson,
  seeConnect,
  seeNoComputer,
  seeSignedInAs,
  seeSignedOut,
  until,
} from '../shared/index.ts';

export default scenario('Two accounts', async (run) => {
  const { page, person: first, downloaded } = await connected(run, LAPTOP);
  const second = newPerson();
  const other = await run.start('connect/launcher');
  await run.step('Add a second account, with its own Computer', async () => {
    await chooseInAccounts(page, first, 'Add another account');
    await chooseInGoogle(page, second);
    await seeNoComputer(page);
    await approve(page, other);
    await seeConnect(page);
    await seeSignedInAs(page, second);
  });
  await run.step('Switch to the first, and nothing is lost', async () => {
    const before = await keptFor(page, second);
    expect(before).not.toEqual([]);
    const downloads = downloaded.length;
    await chooseInAccounts(page, second, `Switch to ${first.email}`);
    await seeSignedInAs(page, first);
    await seeConnect(page);
    expect(await keptFor(page, second)).toEqual(expect.arrayContaining(before));
    expect(downloaded).toHaveLength(downloads);
  });
  await run.step('Sign out of it, and only its data goes', async () => {
    await chooseInAccounts(page, first, `Sign out of ${first.email}`);
    await seeSignedInAs(page, second);
    await seeConnect(page);
    await until(() => keptFor(page, first)).toEqual([]);
    expect(await keptFor(page, second)).not.toEqual([]);
  });
  await run.step('Sign out of the last, and nothing is left', async () => {
    await chooseInAccounts(page, second, `Sign out of ${second.email}`);
    await seeSignedOut(page);
    await until(() => keptForAnyone(page)).toEqual([]);
  });
});
