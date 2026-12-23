import { hostname } from 'node:os';
import { basename, join, resolve } from 'node:path';

export const ownFolder = (folder: string | undefined, environment: string) =>
  folder === undefined ? undefined : join(resolve(folder), environment);

export const computerName = (folder: string | undefined) => {
  const name = hostname().replace(/\.local$/, '');
  return folder === undefined ? name : `${name} (${basename(resolve(folder))})`;
};
