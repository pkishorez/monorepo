import { describe, expect, test } from 'vitest';

import type { Workspace } from '../../../../server/rpc/project/contract/index.js';
import {
  findingsIn,
  packageGraph,
  pathsWithProblems,
  repoGraph,
} from '../logic/shared/index.js';

const unchecked = { _tag: 'Unchecked' as const };

const packageAt = (
  path: string,
  check: Workspace['packages'][number]['check'] = unchecked,
  dependencies: Workspace['packages'][number]['dependencies'] = [],
) => ({ name: path, path, private: true, dependencies, check });

const analysed = (packages: Workspace['packages']) => ({
  workspace: {
    kind: 'monorepo' as const,
    name: 'mono',
    path: '/repo',
    packageManager: 'pnpm' as const,
    packages,
    cycles: [],
    files: ['package.json'],
  },
  links: [],
  cycles: [],
  only: null,
});

describe('the graph of a repo', () => {
  test('a Package cycle is a problem at each Package in it', () => {
    const graph = repoGraph({
      ...analysed([packageAt('a'), packageAt('b')]),
      cycles: [
        ['a', 'b'],
        ['b', 'a'],
      ],
    });
    expect(graph.broken.map(({ from, to }) => [from, to])).toEqual([
      ['a', 'b'],
      ['b', 'a'],
    ]);
  });

  test('a monoverse.json that cannot be read is a problem at its Package', () => {
    const graph = repoGraph(
      analysed([packageAt('a', { _tag: 'Invalid', message: 'Unknown key.' })]),
    );
    expect(findingsIn(graph, 'a').problems).toEqual([
      {
        path: 'a',
        message: 'Its monoverse.json cannot be read: Unknown key.',
        where: 'a',
      },
    ]);
  });
});

describe('the problems of a Package', () => {
  const graph = packageGraph({
    path: 'pkg',
    files: [],
    areas: [],
    imports: [],
    check: {
      _tag: 'Checked',
      excepted: [],
      doors: [],
      warnings: [
        { from: 'pkg/src/a/x.ts', line: 1, column: 1, message: 'Names 4.' },
      ],
      violations: [
        {
          from: 'pkg/src/a/x.ts',
          to: 'pkg/src/b/y.ts',
          line: 3,
          column: 9,
          reason: 'door',
          message: 'Not a door.',
        },
      ],
    },
  });

  test('mark the file they are in and every folder above it, never what it imports', () => {
    const marked = pathsWithProblems(graph);
    for (const path of ['pkg/src/a/x.ts', 'pkg/src/a', 'pkg/src', 'pkg'])
      expect(marked.has(path)).toBe(true);
    expect(marked.has('pkg/src/b/y.ts')).toBe(false);
  });

  test('are listed for the folder asked about, warnings apart', () => {
    expect(findingsIn(graph, 'pkg/src/a')).toEqual({
      problems: [
        {
          path: 'pkg/src/a/x.ts',
          message: 'Not a door.',
          where: 'pkg/src/a/x.ts:3:9',
        },
      ],
      warnings: [
        {
          path: 'pkg/src/a/x.ts',
          message: 'Names 4.',
          where: 'pkg/src/a/x.ts:1:1',
        },
      ],
    });
    expect(findingsIn(graph, 'pkg/src/b')).toEqual({
      problems: [],
      warnings: [],
    });
  });
});
