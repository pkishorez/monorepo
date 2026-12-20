import { describe, expect, it } from 'vitest';
import type {
  ChangedFile,
  FileReview,
} from '../../../../../../../server/rpc/contract/index.js';
import {
  checkOf,
  doneOf,
  filesUnder,
  orderOf,
  rowsOf,
  treeOf,
} from '../shared/tree.js';
import type { FolderRow, Row } from '../shared/tree.js';

const file = (
  path: string,
  status: ChangedFile['status'] = 'modified',
): ChangedFile => ({ path, status, added: 2, removed: 1, hash: `h:${path}` });

const UI = 'devtools/devtools/src/ui';

const FILES = [
  file(`${UI}/apps/shape.ts`),
  file(`${UI}/apps/index.ts`),
  file(`${UI}/projects/actor.tsx`, 'added'),
  file(`${UI}/projects/shape.ts`, 'added'),
  file('README.md'),
];

const CONTEXT = [
  { path: `${UI}/apps/view.tsx`, folder: false },
  { path: `${UI}/tabs`, folder: true },
];

const NONE = new Map<string, FileReview>();

const drawn = (rows: ReadonlyArray<Row>) =>
  rows.map((row) =>
    row.kind === 'folder'
      ? `${'  '.repeat(row.depth)}${row.folder.name}/${row.badge === null ? '' : ` ${row.badge}`}`
      : `${'  '.repeat(row.depth)}${row.leaf.name}${row.leaf.file === null ? ' ·' : ''}`,
  );

const folderNamed = (rows: ReadonlyArray<Row>, name: string) =>
  rows.find(
    (row): row is FolderRow =>
      row.kind === 'folder' && row.folder.name === name,
  )!;

describe('treeOf and rowsOf', () => {
  it('rolls a chain of single folders into one row, and opens until a folder holds two things', () => {
    expect(
      drawn(rowsOf(treeOf(FILES, CONTEXT, false), new Set(), NONE)),
    ).toEqual([
      'devtools/devtools/src/ui/',
      '  apps/ door',
      '    index.ts',
      '    shape.ts',
      '    view.tsx ·',
      '  projects/ new',
      '    actor.tsx',
      '    shape.ts',
      '  tabs/',
      'README.md',
    ]);
  });

  it('leaves out what did not change when only changes are shown', () => {
    expect(
      drawn(rowsOf(treeOf(FILES, CONTEXT, true), new Set(), NONE)),
    ).toEqual([
      'devtools/devtools/src/ui/',
      '  apps/ door',
      '    index.ts',
      '    shape.ts',
      '  projects/ new',
      '    actor.tsx',
      '    shape.ts',
      'README.md',
    ]);
  });

  it('closes a folder it is told to, keeping its row', () => {
    expect(
      drawn(rowsOf(treeOf(FILES, [], true), new Set([`${UI}/apps`]), NONE)),
    ).toEqual([
      'devtools/devtools/src/ui/',
      '  apps/ door',
      '  projects/ new',
      '    actor.tsx',
      '    shape.ts',
      'README.md',
    ]);
  });

  it('marks a folder removed when every file in it went, and its rules when monoverse.json changed', () => {
    const rows = rowsOf(
      treeOf(
        [
          file('old/a.ts', 'deleted'),
          file('old/b.ts', 'deleted'),
          file('pkg/monoverse.json'),
          file('pkg/src.ts'),
        ],
        [],
        true,
      ),
      new Set(),
      NONE,
    );
    expect(folderNamed(rows, 'old').badge).toBe('removed');
    expect(folderNamed(rows, 'pkg').badge).toBe('rules');
  });
});

describe('a folder’s review', () => {
  const states = new Map<string, FileReview>([
    [`${UI}/apps/shape.ts`, 'reviewed'],
    [`${UI}/apps/index.ts`, 'changed'],
    [`${UI}/projects/actor.tsx`, 'reviewed'],
    [`${UI}/projects/shape.ts`, 'reviewed'],
  ]);
  const rows = rowsOf(treeOf(FILES, CONTEXT, false), new Set(), states);

  it('counts the files reviewed under it, a file changed since counting as not', () => {
    const apps = folderNamed(rows, 'apps');
    expect(doneOf(apps)).toBe('1 of 2');
    expect(checkOf(apps)).toBe('some');
    expect(doneOf(folderNamed(rows, 'projects'))).toBe('done');
    expect(checkOf(folderNamed(rows, 'projects'))).toBe('all');
    expect(doneOf(folderNamed(rows, 'devtools/devtools/src/ui'))).toBe(
      '3 of 4',
    );
  });

  it('has no count for a folder with nothing changed in it', () => {
    expect(doneOf(folderNamed(rows, 'tabs'))).toBe('');
    expect(checkOf(folderNamed(rows, 'tabs'))).toBe('none');
  });

  it('gives every changed file under a folder, for its check', () => {
    expect(filesUnder(treeOf(FILES, CONTEXT, false).folders[0]!)).toEqual([
      `${UI}/apps/index.ts`,
      `${UI}/apps/shape.ts`,
      `${UI}/projects/actor.tsx`,
      `${UI}/projects/shape.ts`,
    ]);
  });

  it('orders the changed files as the tree draws them, for Previous and Next', () => {
    expect(orderOf(treeOf(FILES, CONTEXT, false))).toEqual([
      `${UI}/apps/index.ts`,
      `${UI}/apps/shape.ts`,
      `${UI}/projects/actor.tsx`,
      `${UI}/projects/shape.ts`,
      'README.md',
    ]);
  });
});
