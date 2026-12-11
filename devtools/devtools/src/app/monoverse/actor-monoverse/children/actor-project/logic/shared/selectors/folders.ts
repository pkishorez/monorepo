import { isWithin } from '../../../../../../server/rpc/contract/index.js';
import { ancestorsOf } from './paths.js';

export function foldersHolding(
  base: string,
  paths: Iterable<string>,
): ReadonlyArray<string> {
  const folders = new Set<string>();
  for (const path of paths) {
    for (const folder of ancestorsOf(path)) {
      if (folder === base || !isWithin(folder, base)) break;
      folders.add(folder);
    }
  }
  return [...folders].sort();
}

export function isIgnored(
  path: string,
  areas: ReadonlyArray<string> | null,
): boolean {
  if (areas === null) return false;
  return !areas.some((area) => isWithin(path, area) || isWithin(area, path));
}
