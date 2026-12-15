import {
  uncommittedBase,
  type Branches,
} from '../server/rpc/git/contract/index.js';

const isCheckedOut = ({ branches }: Branches, branch: string): boolean =>
  branches.some(({ name, worktree }) => name === branch && worktree !== null);

const usualBase = (
  branches: Branches,
  branch: string | null,
): string | null => {
  const { defaultBase } = branches;
  return branch !== null &&
    branch === defaultBase &&
    isCheckedOut(branches, branch)
    ? uncommittedBase
    : defaultBase;
};

const blockedBy = (
  branches: Branches,
  branch: string | null,
  base: string | null,
): string | null => {
  if (base === null) return 'Choose a branch to compare with.';
  if (branch === base)
    return `${branch} is the branch it is compared with. Choose another to see changes.`;
  if (
    base === uncommittedBase &&
    branch !== null &&
    !isCheckedOut(branches, branch)
  )
    return `${branch} is not checked out, so it has nothing uncommitted.`;
  return null;
};

export function comparisonOf(
  branches: Branches,
  chosenBranch: string | null,
  chosenBase: string | null,
): { readonly base: string | null; readonly blocked: string | null } {
  const branch = chosenBranch ?? branches.current;
  const base = chosenBase ?? usualBase(branches, branch);
  return { base, blocked: blockedBy(branches, branch, base) };
}
