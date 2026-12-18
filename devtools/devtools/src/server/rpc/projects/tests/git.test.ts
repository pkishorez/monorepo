import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect } from 'effect';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  addWorktree,
  branchesOf,
  projectAt,
  removeWorktree,
  worktreesOf,
} from '../git.js';

let main = '';
const git = (...args: Array<string>) =>
  execFileSync('git', ['-C', main, ...args], { stdio: 'ignore' });

beforeEach(() => {
  main = join(
    realpathSync(mkdtempSync(join(tmpdir(), 'devtools-git-'))),
    'shop',
  );
  execFileSync('git', ['init', '-q', '-b', 'main', main]);
  git(
    '-c',
    'user.email=t@kestack.dev',
    '-c',
    'user.name=T',
    'commit',
    '-q',
    '--allow-empty',
    '-m',
    'one',
  );
  git('branch', 'feat/cart');
  git('branch', 'fix');
});
afterEach(() => rmSync(join(main, '..'), { recursive: true, force: true }));

const run = <A, E>(effect: Effect.Effect<A, E>) => Effect.runPromise(effect);

describe('a project', () => {
  it('is its main worktree, opened from anywhere in it', async () => {
    const made = await run(addWorktree(main, 'fix'));
    expect(await run(projectAt(made.path))).toEqual({
      path: main,
      name: 'shop',
    });
  });

  it('is refused for a folder outside git', async () => {
    await expect(run(projectAt(tmpdir()))).rejects.toMatchObject({
      message: `${tmpdir()} is not in a git repository.`,
    });
  });

  it('opens a branch in a new worktree in .claude/worktrees, which it alone may remove', async () => {
    expect(await run(branchesOf(main))).toEqual(['feat/cart', 'fix']);
    const made = await run(addWorktree(main, 'feat/cart'));
    expect(made).toEqual({
      path: join(main, '.claude', 'worktrees', 'feat-cart'),
      branch: 'feat/cart',
      main: false,
      removable: true,
    });
    expect(await run(branchesOf(main))).toEqual(['fix']);
    expect((await run(worktreesOf(made.path))).map((one) => one.main)).toEqual([
      true,
      false,
    ]);

    await expect(run(removeWorktree(main, main))).rejects.toMatchObject({
      message: expect.stringContaining('only the worktrees it made'),
    });
    await run(removeWorktree(main, made.path));
    expect((await run(worktreesOf(main))).map((one) => one.path)).toEqual([
      main,
    ]);
  });
});
