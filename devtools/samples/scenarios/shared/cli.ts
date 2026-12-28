import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import type { Page } from 'playwright-core';
import type { Run, Started } from '@kestack/workbench/scenario';
import { button, see, until } from './page.ts';
import { addressOf } from './sign-in.ts';

const PROGRAM = fileURLToPath(
  new URL('../../cli/dist/todos.mjs', import.meta.url),
);

const LINK = /To sign in, open (\S+)/g;

const lastLink = async (cli: Started) =>
  [...(await cli.log()).matchAll(LINK)].at(-1)?.[1] ?? '';

export const approveCli = async (page: Page, cli: Started, note: string) => {
  await until(() => lastLink(cli)).not.toBe('');
  const back = page.url();
  await page.goto(await lastLink(cli));
  await page.getByRole('textbox', { name: 'Note (optional)' }).fill(note);
  await button(page, 'Approve').click();
  await see(page.getByText('You can close this tab'));
  await page.goto(back);
};

export const addWithCli = async (
  run: Run,
  {
    auth,
    todos,
    cli,
  }: {
    readonly auth: Started;
    readonly todos: Started;
    readonly cli: Started;
  },
  title: string,
) => {
  const env = {
    ...process.env,
    KESTACK_HOME: await run.data(cli),
    AUTH_URL: addressOf(auth),
    TODOS_URL: addressOf(todos),
  };
  return new Promise<string>((done) => {
    execFile(
      process.execPath,
      [PROGRAM, 'add', title],
      { env },
      (_, printed, problem) => done(`${printed}${problem}`),
    );
  });
};
