import type {
  Branch,
  Branches,
} from '../../../../../../server/rpc/git/contract/index.js';

export const branchesFound = (
  branches: Branches,
  query: string,
): ReadonlyArray<Branch> => {
  const wanted = query.trim().toLowerCase();
  const rank = ({ name, remote, worktree }: Branch) =>
    name === branches.current ? 0 : worktree !== null ? 1 : remote ? 3 : 2;
  return branches.branches
    .filter(({ name }) => name.toLowerCase().includes(wanted))
    .toSorted(
      (one, other) =>
        rank(one) - rank(other) || one.name.localeCompare(other.name),
    );
};
