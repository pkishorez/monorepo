import { stat } from 'node:fs/promises';
import { join } from 'node:path';

import type { Branches } from '../../../rpc/git/contract/index.js';
import {
  GitError,
  type Checkout,
  type Placement,
  type Repository,
} from '../contract/index.js';
import { requireGit, runGit } from './run-git.js';

export async function locateRepository(root: string): Promise<Repository> {
  const [toplevel = '', prefix = ''] = (
    await requireGit(
      root,
      ['rev-parse', '--show-toplevel', '--show-prefix'],
      'not-a-repo',
    )
  ).split('\n');
  const [head, listing] = await Promise.all([
    runGit(root, ['symbolic-ref', '--short', '-q', 'HEAD']),
    requireGit(root, ['worktree', 'list', '--porcelain'], 'command-failed'),
  ]);
  const current = head.ok ? head.stdout.trim() : '';
  return {
    toplevel: toplevel.trim(),
    prefix: prefix.trim().replace(/\/$/, ''),
    current: current === '' ? null : current,
    worktrees: parseWorktreeList(listing),
  };
}

export function parseWorktreeList(output: string): Checkout[] {
  const checkouts: Checkout[] = [];
  for (const block of output.split(/\n\s*\n/)) {
    const lines = block.split('\n').filter((line) => line.length > 0);
    if (lines.length === 0) continue;
    let root: string | null = null;
    let branch: string | null = null;
    let bare = false;
    for (const line of lines) {
      if (line.startsWith('worktree ')) root = line.slice('worktree '.length);
      else if (line.startsWith('branch '))
        branch = line.slice('branch '.length).replace(/^refs\/heads\//, '');
      else if (line === 'bare') bare = true;
    }
    if (root === null || bare) continue;
    checkouts.push({ root, branch });
  }
  return checkouts;
}

export async function worktreeFolder(
  repository: Repository,
  root: string,
  branch: string,
): Promise<string | null> {
  const checkout = repository.worktrees.find(
    (worktree) => worktree.branch === branch,
  );
  if (checkout === undefined) return null;
  if (checkout.root === repository.toplevel) return root;
  const folder = join(checkout.root, repository.prefix);
  return (await isDirectory(folder)) ? folder : null;
}

export async function placeBranch(
  root: string,
  branch: string | null,
): Promise<Placement> {
  if (branch === null) return { kind: 'worktree', folder: root };
  if (branch === '' || branch.startsWith('-')) {
    throw new GitError({
      reason: 'unknown-ref',
      baseDir: root,
      cause: `Not a branch: ${branch}`,
    });
  }
  const repository = await locateRepository(root);
  const folder = await worktreeFolder(repository, root, branch);
  if (folder !== null) return { kind: 'worktree', folder };
  const commit = await requireGit(
    root,
    ['rev-parse', '--verify', '--quiet', `${branch}^{commit}`],
    'unknown-ref',
  );
  return { kind: 'commit', repository, commit: commit.trim() };
}

const preferredBases = ['main', 'master', 'develop'];

export async function listBranches(root: string): Promise<Branches> {
  const repository = await locateRepository(root);
  const [names, remoteNames] = await Promise.all([
    branchNames(root, 'refs/heads'),
    branchNames(root, 'refs/remotes'),
  ]);
  const { current } = repository;
  const ordered =
    current !== null && names.includes(current)
      ? [current, ...names.filter((name) => name !== current)]
      : names;
  const local = await Promise.all(
    ordered.map(async (name) => ({
      name,
      remote: false,
      worktree: await worktreeFolder(repository, root, name),
    })),
  );
  const remote = remoteNames.map((name) => ({
    name,
    remote: true,
    worktree: null,
  }));
  const defaultBase =
    preferredBases.find((name) => names.includes(name)) ?? current;
  return { current, defaultBase, branches: [...local, ...remote] };
}

async function branchNames(
  root: string,
  under: 'refs/heads' | 'refs/remotes',
): Promise<string[]> {
  const listing = await requireGit(
    root,
    ['for-each-ref', '--format=%(refname:short)%09%(symref)', under],
    'command-failed',
  );
  return listing
    .split('\n')
    .map((line) => line.split('\t'))
    .filter(([, pointsTo]) => pointsTo === '')
    .map(([name = '']) => name)
    .sort((left, right) => left.localeCompare(right));
}

async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}
