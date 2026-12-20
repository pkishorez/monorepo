import { describe, expect, it } from 'vitest';
import type {
  ChangedFile,
  ChangedFiles,
} from '../../../../../../../server/rpc/contract/index.js';
import {
  ancestorsIn,
  firstSectionOf,
  foldersInside,
  pinnedOf,
  treeOf,
} from '../shared/index.js';

const file = (path: string): ChangedFile => ({
  path,
  status: 'modified',
  added: 1,
  removed: 1,
  hash: `h:${path}`,
});

const changes = (
  files: ReadonlyArray<string>,
  context: ReadonlyArray<string> = [],
  commits: ChangedFiles['commits'] = null,
): ChangedFiles => ({
  title: '',
  range: '',
  summary: '',
  url: null,
  files: files.map(file),
  context,
  commits,
});

const REVIEW = changes(
  ['app/a/one.ts', 'app/a/two.ts', 'app/b/three.ts', 'lib/four.ts'],
  ['lib/old/five.ts', 'lib/old/deep/six.ts'],
);

describe('following the review in the tree', () => {
  it('reads diffs at the commits a pull request resolved to, and a worktree as it is', () => {
    const pullRequest = { _tag: 'PullRequest', number: 7 } as const;
    expect(
      pinnedOf(
        pullRequest,
        changes([], [], { base: 'b'.repeat(40), head: 'h'.repeat(40) }),
      ),
    ).toEqual({ _tag: 'Compare', base: 'b'.repeat(40), head: 'h'.repeat(40) });
    const worktree = { _tag: 'Uncommitted', worktree: '/trees/a' } as const;
    expect(pinnedOf(worktree, changes([]))).toBe(worktree);
    expect(pinnedOf(pullRequest, undefined)).toBeNull();
  });

  it('opens a folder’s review at its first file not reviewed', () => {
    const root = treeOf(REVIEW);
    expect(firstSectionOf(root, 'app', new Map())).toBe('app/a/one.ts');
    expect(
      firstSectionOf(
        root,
        'app',
        new Map([
          ['app/a/one.ts', 'reviewed'],
          ['app/a/two.ts', 'reviewed'],
        ]),
      ),
    ).toBe('app/b/three.ts');
  });

  it('opens the folders that hold the active file', () => {
    expect(ancestorsIn(treeOf(REVIEW), 'app/b/three.ts')).toEqual([
      'app',
      'app/b',
    ]);
  });

  it('finds every folder inside one, to close them', () => {
    const { folder, inside } = foldersInside(treeOf(REVIEW), 'lib');
    expect(folder?.path).toBe('lib');
    expect(inside.map(({ path }) => path)).toEqual(['lib/old', 'lib/old/deep']);
  });
});
