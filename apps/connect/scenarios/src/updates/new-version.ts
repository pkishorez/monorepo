import { expect } from 'playwright/test';
import type { Page } from 'playwright-core';
import { scenario } from '@kestack/workbench/scenario';
import {
  addTodos,
  approve,
  deploy,
  newPerson,
  openTab,
  restoreDeploy,
  savedOn,
  see,
  signIn,
  todo,
  until,
  writeTodo,
} from '../shared/index.ts';

const runs = (page: Page) =>
  page.locator('script[src*="/assets/index-"]').first().getAttribute('src');

const waits = (page: Page) =>
  page.evaluate(async () => {
    const found = await navigator.serviceWorker.getRegistration();
    return found?.waiting?.state ?? null;
  });

const builds = (page: Page) =>
  page.evaluate(async () =>
    (await caches.keys()).filter((name) => name.includes(':precache:')),
  );

export default scenario('A new version of the page', async (run) => {
  const [auth, cloud] = await run.start('auth', 'connect/cloud-server');
  const apps = { auth, cloud };
  const cloudUi = await run.start('connect/ui-to-update');
  const first = await run.step('Put the first version online', () =>
    deploy('1', apps),
  );
  const page = await run.browser(cloudUi, 'Laptop');
  const computer = await run.start('connect/launcher');
  const reload = async () => {
    await page.reload();
    await openTab(page, 'Todos');
  };
  const reloadInto = (version: string) =>
    expect(async () => {
      await reload();
      expect(await runs(page)).toBe(version);
    }).toPass({ timeout: 30_000 });

  await run.step('Use it, and write a todo', async () => {
    await signIn(page, newPerson(), { auth, cloudUi });
    await approve(page, computer);
    await addTodos(page);
    await writeTodo(page, 'Water the plants');
    await savedOn(run, computer, 'Water the plants');
    await until(() => runs(page)).toBe(first);
    await until(() => builds(page)).toHaveLength(1);
  });
  const second = await run.step(
    'Put a second one online, and the first is gone from the server',
    () => deploy('2', apps),
  );
  await run.step(
    'It downloads behind the open page, which goes on as it was',
    async () => {
      await reload();
      await until(() => waits(page)).toBe('installed');
      expect(await runs(page)).toBe(first);
      await writeTodo(page, 'Feed the cat');
      await savedOn(run, computer, 'Feed the cat');
    },
  );
  await run.step(
    'Reload, and it is the second version, in another open tab too',
    async () => {
      const other = await page.context().newPage();
      await other.goto(cloudUi.address ?? '');
      await openTab(other, 'Todos');
      await reloadInto(second);
      for (const tab of [page, other]) {
        await until(() => runs(tab)).toBe(second);
        await see(todo(tab, 'Feed the cat'));
      }
      await other.close();
      await see(todo(page, 'Water the plants'));
      await see(todo(page, 'Feed the cat'));
      await until(() => builds(page)).toHaveLength(1);
    },
  );
  await run.step('It opens with no network too', async () => {
    await page.context().setOffline(true);
    await reload();
    expect(await runs(page)).toBe(second);
    await see(todo(page, 'Water the plants'));
    await page.context().setOffline(false);
  });
  const broken = await run.step(
    'A third one is broken: the second stays',
    async () => {
      const third = await deploy('3', apps, { isBroken: true });
      for (const _ of [1, 2]) {
        await reload();
        await see(todo(page, 'Water the plants'));
        expect(await runs(page)).toBe(second);
      }
      expect(await waits(page)).toBeNull();
      return third;
    },
  );
  await run.step('It is put right, and arrives', async () => {
    const third = await restoreDeploy(broken);
    await reload();
    await until(() => waits(page)).toBe('installed');
    await reloadInto(third);
    await writeTodo(page, 'Call the bank');
    await see(todo(page, 'Water the plants'));
  });
});
