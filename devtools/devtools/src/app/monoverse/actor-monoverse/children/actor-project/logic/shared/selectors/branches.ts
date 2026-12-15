import type {
  Branch,
  Branches,
} from '../../../../../../server/rpc/git/contract/index.js';

export const branchesFound = (
  branches: Branches,
  query: string,
): ReadonlyArray<Branch> => {
  const wanted = query.trim().toLowerCase();
  const rank = ({ name, worktree }: Branch) =>
    name === branches.current ? 0 : worktree === null ? 2 : 1;
  return branches.branches
    .filter(({ name }) => name.toLowerCase().includes(wanted))
    .toSorted(
      (one, other) =>
        rank(one) - rank(other) || one.name.localeCompare(other.name),
    );
};
