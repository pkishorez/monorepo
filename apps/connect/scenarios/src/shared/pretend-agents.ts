import { mkdir, readdir, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Run, Started } from '@kestack/workbench/scenario';

const USUAL = '.claude';

const homeOf = async (run: Run, computer: Started) =>
  join(await run.data(computer), 'pretend-home');

export const signInToClaude = async (
  run: Run,
  computer: Started,
  {
    email,
    folder = USUAL,
  }: { readonly email: string; readonly folder?: string },
) => {
  const home = await homeOf(run, computer);
  await mkdir(join(home, folder), { recursive: true });
  await writeFile(
    join(home, folder === USUAL ? '' : folder, '.claude.json'),
    JSON.stringify({ oauthAccount: { emailAddress: email } }),
  );
};

export const uninstallClaude = async (run: Run, computer: Started) => {
  const programs = join(await homeOf(run, computer), 'programs');
  await rename(join(programs, 'claude'), join(programs, 'claude-gone'));
};

export const installClaude = async (run: Run, computer: Started) => {
  const programs = join(await homeOf(run, computer), 'programs');
  await rename(join(programs, 'claude-gone'), join(programs, 'claude'));
};

export const foldersInHome = async (run: Run, computer: Started) =>
  readdir(await homeOf(run, computer));
