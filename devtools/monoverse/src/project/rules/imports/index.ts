import {
  type Tree,
  enclosing,
  isAtOrInside,
  isIndexFile,
  isInside,
  moduleOf,
  ownerThrough,
  parentOf,
  relativeTo,
} from '../../../shared/tree/index.ts';

export const judgeImport = (
  tree: Tree,
  rule: ImportsRule,
  doors: OpenDoors,
  importer: string,
  target: string,
): ImportVerdict => {
  const root = tree.packageOf(parentOf(importer));
  if (!isInside(target, root) || tree.packageOf(parentOf(target)) !== root)
    return { ok: true };
  const own = moduleOf(tree, parentOf(importer), root);
  const targetModule = moduleOf(tree, parentOf(target), root);
  if (targetModule === own) return { ok: true };

  if (isInside(target, own))
    return isIndexFile(target)
      ? { ok: true }
      : { ok: false, reason: 'inside', module: targetModule };

  if (isIndexFile(target)) {
    if (inTree(importer, target, rule, root)) return { ok: true, tree: true };
    const door = doorOf(importer, parentOf(target), doors, root);
    if (door !== undefined) return { ok: true, door };
  }
  const named = doors.named.find(
    (path) =>
      (path === target || (isIndexFile(target) && path === parentOf(target))) &&
      isInside(importer, parentOf(path)),
  );
  return named === undefined
    ? { ok: false, reason: 'door', doors: doors.folders }
    : { ok: true, door: named, named: true };
};

const inTree = (
  importer: string,
  target: string,
  rule: ImportsRule,
  root: string,
): boolean => {
  const dir = parentOf(target);
  return (rule.trees ?? []).some((pattern) => {
    const holder = enclosing(parentOf(importer), pattern, root)?.owner;
    if (holder === undefined) return false;
    const below = ownerThrough(dir, pattern);
    return dir === holder || (below !== undefined && isInside(below, holder));
  });
};

export const isDoor = (path: string, doors: OpenDoors, root: string): boolean =>
  doors.named.includes(path) || ownersOf(path, doors, root).length > 0;

const ownersOf = (
  folder: string,
  { area, folders }: OpenDoors,
  root: string,
): readonly string[] =>
  isAtOrInside(folder, area)
    ? folders
        .map((pattern) => ownerThrough(folder, pattern))
        .filter((owner): owner is string => owner !== undefined)
        .filter((owner) => isAtOrInside(owner, root))
    : [];

const doorOf = (
  importer: string,
  dir: string,
  doors: OpenDoors,
  root: string,
): string | undefined =>
  [dir, parentOf(dir)].find((folder) =>
    ownersOf(folder, doors, root).some((owner) => isInside(importer, owner)),
  );

export const importMessage = (
  verdict: Exclude<ImportVerdict, { readonly ok: true }>,
  what: string,
  root: string,
): string => {
  if (verdict.reason === 'inside') {
    const module = relativeTo(root, verdict.module);
    return `'${what}' reaches inside ${module}. Import ${module} through its index file, and export what you need from there.`;
  }
  return verdict.doors.length === 0
    ? `'${what}' is beside or above this file, where there are no doors. Move what you need below the files that use it.`
    : `'${what}' is beside or above this file and is not a door. Import a door's index file (${verdict.doors.join(', ')}), or move what you need into one.`;
};

export interface ImportsRule {
  readonly doors: readonly string[];
  readonly trees?: readonly string[];
}
export interface OpenDoors {
  readonly area: string;
  readonly folders: readonly string[];
  readonly named: readonly string[];
}
export type ImportVerdict =
  | {
      readonly ok: true;
      readonly door?: string;
      readonly named?: true;
      readonly tree?: true;
    }
  | {
      readonly ok: false;
      readonly reason: 'inside';
      readonly module: string;
    }
  | {
      readonly ok: false;
      readonly reason: 'door';
      readonly doors: readonly string[];
    };
