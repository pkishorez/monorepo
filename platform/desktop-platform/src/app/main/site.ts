import { existsSync, statSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';

export const SCHEME = 'app';

export interface Site {
  readonly url: string;
  readonly origin: string;
  readonly holds: (target: string) => boolean;
}

export const siteOf = (id: string): Site => {
  const origin = `${SCHEME}://${id}`;
  return {
    url: `${origin}/`,
    origin,
    holds: (target) => target === origin || target.startsWith(`${origin}/`),
  };
};

const isFile = (path: string) => existsSync(path) && statSync(path).isFile();

export const fileFor = (folder: string, path: string): string | undefined => {
  const file = normalize(join(folder, path));
  if (!file.startsWith(normalize(folder) + sep) && file !== normalize(folder))
    return undefined;
  if (isFile(file)) return file;
  return extname(file) === '' ? join(folder, 'index.html') : undefined;
};
