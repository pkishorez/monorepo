import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/*
 * Where each capability an app depends on keeps its other halves. A
 * capability package says so in its package.json, beside its doors:
 *
 *   "kestack": { "capability": { "worker": "./worker", "desktop": "./desktop" } }
 *
 * so an app lists none of them: the PWA's worker starts every `worker`
 * half and the desktop shell's main process runs every `desktop` half,
 * as `cap sync` adds every native half. Only the app's own
 * `dependencies` are read, as `cap sync` reads them.
 */

/** A capability's halves outside the page, each a door of its package. */
export interface CapabilityHalves {
  readonly worker?: string;
  readonly desktop?: string;
}

interface Manifest {
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly kestack?: { readonly capability?: CapabilityHalves };
}

const read = (path: string): Manifest =>
  JSON.parse(readFileSync(path, 'utf8')) as Manifest;

/** A dependency's package.json, found as Node would find the package from `root`. */
const manifestOf = (root: string, name: string): Manifest | undefined => {
  for (let at = root; ; at = dirname(at)) {
    const path = join(at, 'node_modules', name, 'package.json');
    if (existsSync(path)) return read(path);
    if (dirname(at) === at) return undefined;
  }
};

/** The specifier of `half` for every capability the app at `root` depends on, in its dependencies' order. */
export const capabilityHalves = (
  root: string,
  half: keyof CapabilityHalves,
): ReadonlyArray<string> => {
  const own = join(root, 'package.json');
  if (!existsSync(own)) return [];
  const names = Object.keys(read(own).dependencies ?? {});
  return names.flatMap((name) => {
    const door = manifestOf(root, name)?.kestack?.capability?.[half];
    if (door === undefined) return [];
    return [door === '.' ? name : `${name}/${door.replace(/^\.\//, '')}`];
  });
};
