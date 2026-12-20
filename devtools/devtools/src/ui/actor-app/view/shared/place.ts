import type { Where } from '../../../services/devtools-server/contract/index.js';

export const whereLine = ({ found, repo, worktree, branch, path }: Where) => {
  if (!found) return 'Folder not found';
  if (repo === null) return path;
  return [repo, worktree === null ? null : `worktree ${worktree}`, branch, path]
    .filter((part) => part !== null && part !== '')
    .join(' · ');
};
