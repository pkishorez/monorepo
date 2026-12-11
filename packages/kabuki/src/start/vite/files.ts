import { existsSync } from 'node:fs';
import path from 'node:path';

export interface FileOptions {
  readonly app?: string;
  readonly loaders?: string;
}

export interface Files {
  readonly app: string;
  readonly loaders: string | undefined;
}

const EXTENSIONS = ['.tsx', '.ts', '.jsx', '.js', '.mts', '.mjs'];

const find = (root: string, name: string): string | undefined => {
  const at = path.resolve(root, name);
  if (path.extname(at) && existsSync(at)) return at;
  return EXTENSIONS.map((extension) => `${at}${extension}`).find((file) =>
    existsSync(file),
  );
};

const required = (root: string, name: string, what: string) => {
  const found = find(root, name);
  if (!found)
    throw new Error(
      `[@kestack/kabuki/start] no ${what} at ${path.join(root, name)}: write it, or name where it is in start({ … })`,
    );
  return found;
};

export const findFiles = (root: string, options: FileOptions): Files => ({
  app: required(root, options.app ?? 'src/app', 'app'),
  loaders: options.loaders
    ? required(root, options.loaders, 'Loaders')
    : find(root, 'src/loaders.server'),
});
