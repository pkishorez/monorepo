import { join } from 'node:path';

import { describe, expect, test } from 'vitest';

import { withFixture } from '../../../tests/git-fixture.js';
import { listBranches, parseWorktreeList } from '../real/repository.js';

describe('parseWorktreeList', () => {
  test('reads branch, detached, and bare checkouts', () => {
    const output = [
      'worktree /repo',
      'HEAD aaa',
      'branch refs/heads/main',
      '',
      'worktree /repo-wt',
      'HEAD bbb',
      'detached',
      '',
      'worktree /repo.git',
      'bare',
      '',
    ].join('\n');
    expect(parseWorktreeList(output)).toEqual([
      { root: '/repo', branch: 'main' },
      { root: '/repo-wt', branch: null },
    ]);
  });

  test('leaves out a bare repository', () => {
    const output = [
      'worktree /repo.git',
      'bare',
      '',
      'worktree /main',
      'HEAD aaa',
      'branch refs/heads/main',
      '',
    ].join('\n');
    expect(parseWorktreeList(output)).toEqual([
      { root: '/main', branch: 'main' },
    ]);
  });
});

describe('the branches of a Project', () => {
  test('start with the local ones, the current first, each with the worktree folder it is read from', () =>
    withFixture(async ({ repo, worktree, git }) => {
      git(repo, 'branch', 'develop');
      expect(await listBranches(repo)).toEqual({
        current: 'main',
        defaultBase: 'main',
        branches: [
          { name: 'main', remote: false, worktree: repo },
          { name: 'develop', remote: false, worktree: null },
          { name: 'feature', remote: false, worktree: null },
          { name: 'wip', remote: false, worktree },
        ],
      });
    }));

  test('end with the remote branches, without the pointer to the default one', () =>
    withFixture(async ({ repo, git }) => {
      git(repo, 'update-ref', 'refs/remotes/origin/main', 'main');
      git(repo, 'update-ref', 'refs/remotes/origin/feat/theirs', 'feature');
      git(
        repo,
        'symbolic-ref',
        'refs/remotes/origin/HEAD',
        'refs/remotes/origin/main',
      );
      const { branches, defaultBase } = await listBranches(repo);
      expect(defaultBase).toBe('main');
      expect(branches.slice(-3)).toEqual([
        { name: 'wip', remote: false, worktree: expect.any(String) },
        { name: 'origin/feat/theirs', remote: true, worktree: null },
        { name: 'origin/main', remote: true, worktree: null },
      ]);
    }));

  test('of a folder inside the repository name that folder in each worktree', () =>
    withFixture(async ({ repo, worktree }) => {
      const root = join(repo, 'packages/core');
      const branches = await listBranches(root);
      expect(branches.branches).toEqual([
        { name: 'main', remote: false, worktree: root },
        { name: 'feature', remote: false, worktree: null },
        {
          name: 'wip',
          remote: false,
          worktree: join(worktree, 'packages/core'),
        },
      ]);
    }));

  test('start Compare-to at main, else master, else develop, else the current one', () =>
    withFixture(async ({ worktree, git }) => {
      git(worktree, 'branch', '-m', 'main', 'trunk');
      expect((await listBranches(worktree)).defaultBase).toBe('wip');
      git(worktree, 'branch', 'develop', 'trunk');
      expect((await listBranches(worktree)).defaultBase).toBe('develop');
      git(worktree, 'branch', 'master', 'trunk');
      expect((await listBranches(worktree)).defaultBase).toBe('master');
    }));

  test('of a detached folder have no current one', () =>
    withFixture(async ({ worktree, git }) => {
      git(worktree, 'checkout', '-q', '--detach');
      const branches = await listBranches(worktree);
      expect(branches.current).toBeNull();
      expect(branches.branches.map(({ name }) => name)).toEqual([
        'feature',
        'main',
        'wip',
      ]);
    }));
});
