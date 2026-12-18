import { posix } from 'node:path';
import type { Config, Entry, Exception, For } from '../config/index.ts';
import {
  type Tree,
  isIndexFile,
  isInside,
  matches,
  moduleOf,
  parentOf,
  relativeTo,
} from '../../shared/tree/index.ts';

export const judgeInside = (
  { tree, pkg, config }: Place,
  file: string,
  target: string,
): Judgement => {
  const own = moduleOf(tree, parentOf(file), pkg);
  const into = moduleOf(tree, parentOf(target), pkg);
  if (into === own) return { by: 'same' };
  if (isInside(target, own) && isIndexFile(target) && parentOf(target) === into)
    return { by: 'child' };

  const from = relativeTo(pkg, file);
  const to = relativeTo(pkg, target);
  const above = isIndexFile(to) && isInside(from, parentOf(to));
  const door = above
    ? undefined
    : config.folders.find((entry) =>
        doorsOf(to).some(
          (place) =>
            posix.matchesGlob(place, entry.key) &&
            mayEnter(from, place, entry.for),
        ),
      );
  if (door !== undefined) return { by: 'door', entry: door };

  const exception = config.exceptions.find((each) => excepts(each, from, to));
  if (exception !== undefined) return { by: 'exception', exception };

  return isInside(target, own)
    ? { problem: 'inside', module: relativeTo(pkg, into) }
    : { problem: 'door' };
};

export const doorsOf = (to: string): readonly string[] => {
  if (!isIndexFile(to)) return [to];
  const folder = parentOf(to);
  return folder === '' ? [to] : [to, folder, parentOf(folder)];
};

export const mayEnter = (from: string, door: string, who: For): boolean => {
  if (who === '*') return isInside(from, parentOf(door));
  return who.some((one) =>
    one.startsWith('.')
      ? isInside(from, folderAt(door, one))
      : matches(from, one),
  );
};

export const excepts = (
  { from, to }: Exception,
  file: string,
  target: string,
): boolean =>
  (from === '*' || matches(file, from)) && (to === '*' || matches(target, to));

export const mayImport = (who: For, name: string, from: string): boolean =>
  who === '*' ||
  who.some((one) => {
    const { pkg, folder } = splitGuest(one);
    return (
      posix.matchesGlob(name, pkg) &&
      (folder === undefined || matches(from, folder))
    );
  });

export const splitGuest = (
  guest: string,
): { readonly pkg: string; readonly folder: string | undefined } => {
  const parts = guest.split('/');
  const size = guest.startsWith('@') ? 2 : 1;
  const folder = parts.slice(size).join('/');
  return { pkg: parts.slice(0, size).join('/'), folder: folder || undefined };
};

export const exportOf = (
  entries: readonly Entry[],
  subpath: string,
): Entry | undefined =>
  entries.find(({ key }) => key === subpath) ??
  entries.find(({ key }) => fitsPattern(subpath, key));

const fitsPattern = (subpath: string, key: string): boolean => {
  const star = key.indexOf('*');
  return (
    star !== -1 &&
    subpath.length >= key.length - 1 &&
    subpath.startsWith(key.slice(0, star)) &&
    subpath.endsWith(key.slice(star + 1))
  );
};

const folderAt = (door: string, relative: string): string => {
  const folder = posix.normalize(posix.join(door, relative));
  return folder === '.' ? '' : folder;
};

export interface Place {
  readonly tree: Tree;
  readonly pkg: string;
  readonly config: Config;
}

export type Judgement =
  | { readonly by: 'same' | 'child' }
  | { readonly by: 'door'; readonly entry: Entry }
  | { readonly by: 'exception'; readonly exception: Exception }
  | { readonly problem: 'inside'; readonly module: string }
  | { readonly problem: 'door' };
