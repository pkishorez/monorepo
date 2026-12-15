import { describe, expect, test } from 'vitest';

import { foldersAbove, foldersHolding } from '../logic/shared/index.js';

describe('folders', () => {
  test('the folders holding some paths, so opening them shows those', () => {
    expect(foldersHolding('', ['packages/core', 'apps/web'])).toEqual([
      'apps',
      'packages',
    ]);
    expect(foldersHolding('pkg', ['pkg/src/a/x.ts', 'other/y.ts'])).toEqual([
      'pkg/src',
      'pkg/src/a',
    ]);
  });

  test('the folders above a path stop at the base', () => {
    expect(foldersAbove('pkg', 'pkg/src/a/x.ts')).toEqual([
      'pkg/src/a',
      'pkg/src',
    ]);
  });
});
