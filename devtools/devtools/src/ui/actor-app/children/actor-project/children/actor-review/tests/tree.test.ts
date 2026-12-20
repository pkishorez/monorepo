import { describe, expect, it } from 'vitest';
import type {
  ChangedFile,
  ChangedFiles,
} from '../../../../../../../server/rpc/contract/index.js';
import { rowsOf } from '../children/actor-tree/shared/index.js';
import {
  nextFileOf,
  nextFolderOf,
  previousFileOf,
  previousFolderOf,
  treeOf,
} from '../shared/index.js';
import type { Folder } from '../shared/index.js';

const file = (
  path: string,
  status: ChangedFile['status'] = 'modified',
): ChangedFile => ({ path, status, added: 2, removed: 1, hash: `h:${path}` });

const changes = (
  files: ReadonlyArray<ChangedFile>,
  context: ChangedFiles['context'] = [],
): ChangedFiles => ({
  title: '',
  range: '',
  summary: '',
  url: null,
  files,
  context,
  commits: null,
});

const UI = 'devtools/devtools/src/ui';

const REVIEW = changes(
  [
    file(`${UI}/apps/shape.ts`),
    file(`${UI}/apps/index.ts`),
    file(`${UI}/projects/actor.tsx`, 'added'),
    file(`${UI}/projects/shape.ts`, 'added'),
    file(`${UI}/recent/recent.ts`, 'deleted'),
    file('README.md'),
  ],
  [`${UI}/apps/view.tsx`, `${UI}/tabs/tabs.tsx`],
);

const find = (root: Folder, name: string): Folder =>
  root.folders[0]!.folders.find((one) => one.name === name)!;

const drawn = (root: Folder) =>
  rowsOf(root, new Map(), '', false, false, new Map()).map(
    (row) =>
      `${'  '.repeat(row.depth)}${row.name}${row.kind === 'folder' ? `/ ${row.colour}${row.open ? ' open' : ''}` : ` ${row.colour}`}`,
  );

describe('treeOf', () => {
  it('rolls a chain of single folders into one row, and opens a changed folder alone at its level', () => {
    expect(drawn(treeOf(REVIEW))).toEqual([
      'devtools/devtools/src/ui/ modified open',
      '  apps/ modified',
      '  projects/ added',
      '  recent/ deleted',
      '  tabs/ unchanged',
      'README.md modified',
    ]);
  });

  it('shows the whole repository, an unchanged chain of single folders rolled into one closed row', () => {
    expect(
      drawn(
        treeOf(
          changes(
            [file('apps/one/a.ts')],
            ['apps/one/b.ts', 'foundation/core/src/index.ts', 'package.json'],
          ),
        ),
      ),
    ).toEqual([
      'apps/one/ modified open',
      '  a.ts modified',
      '  b.ts unchanged',
      'foundation/core/src/ unchanged',
      'package.json unchanged',
    ]);
  });

  it('colours a folder by every file under it', () => {
    const root = treeOf(REVIEW);
    expect(find(root, 'projects').colour).toBe('added');
    expect(find(root, 'recent').colour).toBe('deleted');
    expect(find(root, 'apps').colour).toBe('modified');
    expect(find(root, 'tabs').colour).toBe('unchanged');
    expect(
      treeOf(
        changes([file('new/a.ts', 'added'), file('new/deep/b.ts', 'added')]),
      ).folders[0]?.colour,
    ).toBe('added');
    expect(
      treeOf(changes([file('mixed/a.ts', 'added')], ['mixed/old.ts']))
        .folders[0]?.colour,
    ).toBe('modified');
  });

  it('starts closed two changed folders side by side, and closed an unchanged one', () => {
    const root = treeOf(REVIEW);
    const ui = root.folders[0]!;
    expect(ui.opens).toBe(true);
    expect(ui.folders.map(({ opens }) => opens)).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });

  it('keeps a folder as the person left it, over how it starts', () => {
    const root = treeOf(REVIEW);
    const rows = rowsOf(
      root,
      new Map([
        [`${UI}/apps`, true],
        [UI, true],
      ]),
      '',
      false,
      false,
      new Map(),
    );
    expect(rows.map(({ name }) => name)).toEqual([
      'devtools/devtools/src/ui',
      'apps',
      'index.ts',
      'shape.ts',
      'view.tsx',
      'projects',
      'recent',
      'tabs',
      'README.md',
    ]);
  });

  it('is made once for one answer', () => {
    expect(treeOf(REVIEW)).toBe(treeOf(REVIEW));
  });
});

describe('next and previous', () => {
  const root = treeOf(REVIEW);

  it('steps through the changed files in the order the tree shows them', () => {
    expect(root.changed).toEqual([
      `${UI}/apps/index.ts`,
      `${UI}/apps/shape.ts`,
      `${UI}/projects/actor.tsx`,
      `${UI}/projects/shape.ts`,
      `${UI}/recent/recent.ts`,
      'README.md',
    ]);
    expect(nextFileOf(root.changed, null)).toBe(`${UI}/apps/index.ts`);
    expect(nextFileOf(root.changed, `${UI}/apps/shape.ts`)).toBe(
      `${UI}/projects/actor.tsx`,
    );
    expect(nextFileOf(root.changed, 'README.md')).toBeNull();
    expect(previousFileOf(root.changed, `${UI}/apps/index.ts`)).toBeNull();
    expect(previousFileOf(root.changed, 'README.md')).toBe(
      `${UI}/recent/recent.ts`,
    );
  });

  it('steps to the next folder with changes, past the folders inside the open one', () => {
    expect(nextFolderOf(root, UI)).toBeNull();
    expect(nextFolderOf(root, `${UI}/apps`)).toBe(`${UI}/projects`);
    expect(previousFolderOf(root, `${UI}/projects`)).toBe(`${UI}/apps`);
    expect(previousFolderOf(root, `${UI}/apps`)).toBeNull();
  });
});
