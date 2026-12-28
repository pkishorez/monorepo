import { execFile } from 'node:child_process';
import { readdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { Started } from '@kestack/workbench/scenario';

const HERE = new URL('../../', import.meta.url);
const ASSETS = new URL('dist/assets/', HERE);

export const deploy = async (
  version: string,
  { auth, cloud }: { readonly auth: Started; readonly cloud: Started },
  { isBroken = false } = {},
) => {
  await promisify(execFile)('pnpm', ['build:ui-to-update'], {
    cwd: fileURLToPath(HERE),
    env: {
      ...process.env,
      VITE_AUTH_URL: auth.address ?? '',
      VITE_CLOUD_URL: '/cloud',
      VITE_CLOUD_URL_FOR_APPS: `${cloud.address}?version=${version}`,
    },
  });
  const files = await readdir(ASSETS);
  const main = files.find((file) => /^index-.*\.js$/.test(file)) ?? '';
  if (isBroken) await rm(new URL(main, ASSETS));
  return `/assets/${main}`;
};
