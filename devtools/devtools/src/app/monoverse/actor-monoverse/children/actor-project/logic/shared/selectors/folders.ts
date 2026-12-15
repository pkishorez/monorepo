import { isWithin } from '../../../../../../server/rpc/contract/index.js';
import { ancestorsOf } from './paths.js';

export function foldersAbove(
  base: string,
  path: string,
): ReadonlyArray<string> {
  return ancestorsOf(path).filter(
    (folder) => folder !== base && isWithin(folder, base),
  );
}

export function foldersHolding(
  base: string,
  paths: Iterable<string>,
): ReadonlyArray<string> {
  const folders = new Set<string>();
  for (const path of paths)
    for (const folder of foldersAbove(base, path)) folders.add(folder);
  return [...folders].sort();
}
