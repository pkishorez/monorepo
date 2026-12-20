import type { Branch } from '../../../../../server/rpc/contract/index.js';
import { agoOf } from '../../../shared/index.js';

const STALE = 30 * 24 * 60 * 60 * 1000;

export interface BranchRow {
  readonly branch: Branch;
  readonly lead: string;
  readonly caption: string;
  readonly stale: boolean;
}

const distanceOf = (branch: Branch) => {
  if (branch.against === null) return null;
  if (branch.ahead === 0 && branch.behind === 0)
    return `${branch.against} · up to date`;
  if (branch.behind === 0) return `${branch.ahead} ahead of ${branch.against}`;
  return `${branch.ahead} ahead · ${branch.behind} behind ${branch.against}`;
};

const order = (one: Branch, other: Branch) =>
  Number(other.main) - Number(one.main) ||
  other.committedAt - one.committedAt ||
  one.name.localeCompare(other.name);

export const branchRowsOf = (
  branches: ReadonlyArray<Branch>,
  how: { readonly hideMerged: boolean; readonly text: string },
  now: number,
): ReadonlyArray<BranchRow> => {
  const words = how.text.trim().toLowerCase();
  const kept = branches.filter(
    (branch) =>
      (!how.hideMerged || !branch.merged) &&
      (words === '' || branch.name.toLowerCase().includes(words)),
  );
  const names = new Set(kept.map(({ name }) => name));
  const under = (parent: string | null) =>
    kept
      .filter((branch) =>
        parent === null
          ? branch.parent === null || !names.has(branch.parent)
          : branch.parent === parent,
      )
      .sort(order);
  const rows: Array<BranchRow> = [];
  const walk = (parent: string | null, rails: string) => {
    const children = under(parent);
    children.forEach((branch, at) => {
      const last = at === children.length - 1;
      rows.push({
        branch,
        lead: parent === null ? '' : `${rails}${last ? '└─' : '├─'}`,
        caption: [distanceOf(branch), agoOf(branch.committedAt, now)]
          .filter((part) => part !== null)
          .join(' · '),
        stale: !branch.main && now - branch.committedAt > STALE,
      });
      walk(
        branch.name,
        parent === null ? '' : `${rails}${last ? '   ' : '│  '}`,
      );
    });
  };
  walk(null, '');
  return rows;
};
