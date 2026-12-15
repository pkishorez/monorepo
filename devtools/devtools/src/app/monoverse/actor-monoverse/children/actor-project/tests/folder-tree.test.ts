import { describe, expect, test } from 'vitest';

import {
  buildTree,
  foldersInside,
  searchTree,
  visibleOf,
  visibleRows,
} from '../logic/shared/index.js';

const files = (...paths: Array<string>) =>
  paths.map((path) => ({ path, kind: 'file' as const }));

describe('the folder tree', () => {
  const tree = buildTree(
    'pkg',
    files(
      'pkg/src/b.ts',
      'pkg/src/a/x.ts',
      'pkg/README.md',
      'pkg/src/a/deep/y.ts',
      'other/z.ts',
    ),
  );
  const isOpen = (path: string) => path === 'pkg/src';

  test('holds the folders between the files, folders first, each by name', () => {
    const shape = (node: (typeof tree)['root']): unknown =>
      node.children.map((child) =>
        child.kind === 'folder' ? { [child.name]: shape(child) } : child.name,
      );
    expect(shape(tree.root)).toEqual([
      { src: [{ a: [{ deep: ['y.ts'] }, 'x.ts'] }, 'b.ts'] },
      'README.md',
    ]);
    expect(tree.nodes.has('other/z.ts')).toBe(false);
  });

  test('shows what is in the root, and inside every open folder', () => {
    expect(
      visibleRows(tree.root, isOpen).map(
        ({ node, depth }) => `${depth}:${node.path}`,
      ),
    ).toEqual([
      '0:pkg/src',
      '1:pkg/src/a',
      '1:pkg/src/b.ts',
      '0:pkg/README.md',
    ]);
  });

  test('shows one folder alone, its rows starting at the edge', () => {
    expect(
      visibleRows(tree.nodes.get('pkg/src/a')!, () => false).map(
        ({ node, depth }) => `${depth}:${node.path}`,
      ),
    ).toEqual(['0:pkg/src/a/deep', '0:pkg/src/a/x.ts']);
  });

  test('a path is on screen as itself, or as the outermost closed folder above it', () => {
    const shown = (path: string, from = 'pkg') =>
      visibleOf(tree, from, isOpen, path);
    expect(shown('pkg/src/b.ts')).toBe('pkg/src/b.ts');
    expect(shown('pkg/src/a/deep/y.ts')).toBe('pkg/src/a');
    expect(visibleOf(tree, 'pkg', () => false, 'pkg/src/a/x.ts')).toBe(
      'pkg/src',
    );
    expect(shown('other/z.ts')).toBeUndefined();
    expect(shown('pkg/src/a/deep/y.ts', 'pkg/src/a')).toBe('pkg/src/a/deep');
    expect(shown('pkg/src/b.ts', 'pkg/src/a')).toBeUndefined();
  });

  test('a Package is one leaf standing for its folder, and keeps its label', () => {
    const repo = buildTree(
      '',
      [
        ...files('package.json', 'packages/core/src/x.ts'),
        { path: 'packages/core', kind: 'package' },
        { path: 'apps/web', kind: 'package' },
      ],
      new Map([['packages/core', '@me/core']]),
    );
    expect(repo.nodes.get('packages/core')).toMatchObject({
      kind: 'package',
      label: '@me/core',
      children: [],
    });
    expect(repo.nodes.has('packages/core/src/x.ts')).toBe(false);
  });

  test('names every folder inside one, at any depth', () => {
    expect(foldersInside(tree.root)).toEqual([
      'pkg/src',
      'pkg/src/a',
      'pkg/src/a/deep',
    ]);
  });
});

describe('searching the tree', () => {
  const tree = buildTree(
    '',
    [
      ...files('src/tree.ts', 'src/a/subtree.ts', 'tree-kit/notes.md'),
      { path: 'packages/core', kind: 'package' },
    ],
    new Map([['packages/core', '@acme/tree']]),
  );

  test('lists names starting with the words, then holding them, then labels, then paths', () => {
    expect(searchTree(tree, ' Tree ').map(({ path }) => path)).toEqual([
      'tree-kit',
      'src/tree.ts',
      'src/a/subtree.ts',
      'packages/core',
      'tree-kit/notes.md',
    ]);
  });

  test('finds nothing before anything is typed', () => {
    expect(searchTree(tree, '  ')).toEqual([]);
  });
});
