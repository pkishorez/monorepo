import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** A plugin's halves outside the page, each a door of its package. */
export interface PluginHalves {
  readonly worker?: string;
  readonly desktop?: string;
}

interface Manifest {
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly kestack?: { readonly plugin?: PluginHalves };
}

const read = (path: string): Manifest =>
  JSON.parse(readFileSync(path, 'utf8')) as Manifest;

const manifestOf = (root: string, name: string): Manifest | undefined => {
  for (let at = root; ; at = dirname(at)) {
    const path = join(at, 'node_modules', name, 'package.json');
    if (existsSync(path)) return read(path);
    if (dirname(at) === at) return undefined;
  }
};

/** The specifier of `half` for every plugin the app at `root` depends on, in its dependencies' order. */
export const pluginHalves = (
  root: string,
  half: keyof PluginHalves,
): ReadonlyArray<string> => {
  const own = join(root, 'package.json');
  if (!existsSync(own)) return [];
  const names = Object.keys(read(own).dependencies ?? {});
  return names.flatMap((name) => {
    const door = manifestOf(root, name)?.kestack?.plugin?.[half];
    if (door === undefined) return [];
    return [door === '.' ? name : `${name}/${door.replace(/^\.\//, '')}`];
  });
};
