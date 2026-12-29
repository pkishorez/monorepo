import { randomUUID } from 'node:crypto';
import type { Page } from 'playwright-core';
import type { Run, Started } from '@kestack/workbench/scenario';
import { seeTab } from './apps.ts';
import { button, until } from './page.ts';

export interface Person {
  readonly as: string;
  readonly email: string;
  readonly account: string;
}

interface Apps {
  readonly auth: Started;
  readonly cloudUi: Started;
}

const PHONE = { width: 390, height: 844 };

export const newPerson = (): Person => {
  const as = `agent-${randomUUID().slice(0, 8)}`;
  return { as, email: `${as}@kestack.test`, account: `fake-${as}` };
};

const LINK = /To sign in, open (\S+)/g;

const lastLink = async (computer: Started) =>
  [...(await computer.log()).matchAll(LINK)].at(-1)?.[1] ?? '';

export const signIn = async (
  page: Page,
  { as }: Person,
  { auth, cloudUi }: Apps,
) => {
  const asked = new URL('/api/auth/fake/sign-in', auth.address ?? '');
  asked.searchParams.set('as', as);
  asked.searchParams.set('return_to', cloudUi.address ?? '');
  await page.goto(asked.href);
};

export const approve = async (page: Page, computer: Started) => {
  await until(() => lastLink(computer)).not.toBe('');
  const back = page.url();
  await page.goto(await lastLink(computer));
  await button(page, 'Approve').click();
  await until(() => computer.log()).toContain('Connect is Online');
  await page.goto(back);
};

export const connected = async (
  run: Run,
  ui = 'connect/cloud-ui',
  launcher = 'connect/launcher',
) => {
  const person = newPerson();
  const [auth, cloud, cloudUi] = await run.start(
    'auth',
    'connect/cloud-server',
    ui,
  );
  const [page, computer] = await Promise.all([
    run.browser(cloudUi, 'Laptop'),
    run.start(launcher),
  ]);
  await run.step('Sign in, and connect a Computer', async () => {
    await signIn(page, person, { auth, cloudUi });
    await approve(page, computer);
    await seeTab(page, 'Assistant');
  });
  return { person, auth, cloud, cloudUi, page, computer };
};

export const withPretendAgents = (run: Run) =>
  connected(run, 'connect/cloud-ui', 'connect/launcher-with-pretend-agents');

export const onPhone = async (
  run: Run,
  { person, ...apps }: Apps & { readonly person: Person },
  prepare: (phone: Page) => Promise<void> = async () => {},
) => {
  const phone = await run.browser(apps.cloudUi, 'Phone');
  await phone.setViewportSize(PHONE);
  await prepare(phone);
  await signIn(phone, person, apps);
  return phone;
};
