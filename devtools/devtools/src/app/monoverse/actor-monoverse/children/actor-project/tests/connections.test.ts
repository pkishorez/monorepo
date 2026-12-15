import { describe, expect, test } from 'vitest';

import {
  buildTree,
  pictureOf,
  tiesOf,
  visibleOf,
  type Graph,
} from '../logic/shared/index.js';

const files = [
  'src/app/feed/actor.ts',
  'src/app/feed/rows/row.ts',
  'src/app/list/actor.ts',
  'src/app/index.ts',
  'src/cli/main.ts',
  'src/cli/serve/serve.ts',
];

const graph: Graph = {
  base: '',
  files,
  packages: [],
  areas: [],
  links: [
    ['src/app/feed/actor.ts', 'src/app/feed/rows/row.ts'],
    ['src/app/feed/actor.ts', 'src/app/list/actor.ts'],
    ['src/app/feed/rows/row.ts', 'src/app/index.ts'],
    ['src/cli/serve/serve.ts', 'src/app/feed/actor.ts'],
    ['src/cli/main.ts', 'src/app/feed/rows/row.ts'],
    ['src/app/list/actor.ts', 'src/app/feed/rows/row.ts'],
  ],
  broken: [
    { from: 'src/app/feed/rows/row.ts', to: 'src/app/index.ts', message: '' },
  ],
  warned: [],
};

describe('the picture around a folder', () => {
  const picture = pictureOf(graph, 'src/app/feed');

  test('groups what is beside it, the most connected first, a broken one before all', () => {
    expect(
      picture.uses.map(({ path, kind, broken }) => [path, kind, broken]),
    ).toEqual([
      ['src/app/index.ts', 'file', true],
      ['src/app/list', 'folder', false],
    ]);
    expect(
      picture.usedBy.map(({ path, kind, count }) => [path, kind, count]),
    ).toEqual([
      ['src/cli', 'folder', 2],
      ['src/app/list', 'folder', 1],
    ]);
  });

  test('leaves out links between the files inside it', () => {
    expect(pictureOf(graph, 'src')).toEqual({ uses: [], usedBy: [] });
  });
});

test('the picture around a file names each file, not its folder', () => {
  const { uses, usedBy } = pictureOf(graph, 'src/app/feed/rows/row.ts');
  expect(uses.map(({ path }) => path)).toEqual(['src/app/index.ts']);
  expect(usedBy.map(({ path }) => path)).toEqual([
    'src/app/feed/actor.ts',
    'src/app/list/actor.ts',
    'src/cli/main.ts',
  ]);
});

describe('the rows tied to what is selected', () => {
  const tree = buildTree(
    '',
    files.map((path) => ({ path, kind: 'file' as const })),
  );
  const ties = (centre: string, open: ReadonlyArray<string>) =>
    Object.fromEntries(
      tiesOf(graph, centre, (path) =>
        visibleOf(tree, '', (folder) => open.includes(folder), path),
      ),
    );

  test('say which way each link goes and which is not allowed, at the closed folder that stands for it', () => {
    expect(ties('src/app/feed', ['src', 'src/app'])).toEqual({
      'src/app/index.ts': { towards: ['uses'], broken: true },
      'src/app/list': { towards: ['uses', 'usedBy'], broken: false },
      'src/cli': { towards: ['usedBy'], broken: false },
    });
  });

  test('never mark a folder that holds the selection', () => {
    expect(ties('src/app/feed', ['src'])).toEqual({
      'src/cli': { towards: ['usedBy'], broken: false },
    });
  });
});
