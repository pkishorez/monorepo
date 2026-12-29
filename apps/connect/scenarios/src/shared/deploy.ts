import { execFile } from 'node:child_process';
import { readdir, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { Started } from '@kestack/workbench/scenario';

const HERE = new URL('../../', import.meta.url);
const ASSETS = new URL('dist/assets/', HERE);
const HELD = new URL('dist/.held-index.js', HERE);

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
  if (isBroken) await rename(new URL(main, ASSETS), HELD);
  return `/assets/${main}`;
};

export const restoreDeploy = async (asset: string) => {
  const main = asset.replace(/^\/assets\//, '');
  await rename(HELD, new URL(main, ASSETS));
  return asset;
};
