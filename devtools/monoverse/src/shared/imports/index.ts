import {
  type Tree,
  enclosing,
  isIndexFile,
  isInside,
  moduleOf,
  ownerThrough,
  parentOf,
  relativeTo,
} from '../tree/index.ts';

export const judgeImport = (
  tree: Tree,
  rule: ImportsRule,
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

  if (!isIndexFile(target))
    return isDoorFile(importer, target, rule, root)
      ? { ok: true, door: target }
      : { ok: false, reason: 'door', doors: rule.doors };
  if (inTree(importer, target, rule, root)) return { ok: true };
  const door = doorOf(importer, parentOf(target), rule, root);
  return door === undefined
    ? { ok: false, reason: 'door', doors: rule.doors }
    : { ok: true, door };
};

const isDoorFile = (
  importer: string,
  target: string,
  rule: ImportsRule,
  root: string,
): boolean =>
  (rule.doorFiles ?? []).includes(relativeTo(root, target)) &&
  isInside(importer, parentOf(target));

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

const doorOf = (
  importer: string,
  dir: string,
  rule: ImportsRule,
  root: string,
): string | undefined =>
  [dir, parentOf(dir)].find((folder) =>
    rule.doors.some((door) => {
      const owner = ownerThrough(folder, door);
      return (
        owner !== undefined &&
        (owner === root || isInside(owner, root)) &&
        isInside(importer, owner)
      );
    }),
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
    ? `'${what}' is beside or above this file, and this package has no doors. Move what you need below the files that use it.`
    : `'${what}' is beside or above this file and is not a door. Import a door's index file (${verdict.doors.join(', ')}), or move what you need into one.`;
};

export interface ImportsRule {
  readonly doors: readonly string[];
  readonly trees?: readonly string[];
  readonly doorFiles?: readonly string[];
}
export type ImportVerdict =
  | { readonly ok: true; readonly door?: string }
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
