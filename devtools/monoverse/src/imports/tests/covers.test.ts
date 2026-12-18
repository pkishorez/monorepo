import { describe, expect, it } from 'vitest';
import { pkg, repo } from './repo.ts';

const files = {
  'a/package.json': pkg('a'),
  'a/src/x/index.ts': "import '../../legacy/deep/part.ts';",
  'a/legacy/deep/part.ts': "import '../../src/x/index.ts';",
};

describe('covers', () => {
  it('checks only the folders it names, and leaves the rest free', () => {
    const checked = repo({ ...files, 'a/monoverse.json': { covers: ['src'] } });
    expect(checked.problems).toEqual([]);
    expect(
      checked.by('a/src/x/index.ts', '../../legacy/deep/part.ts')?.by,
    ).toBe('outside');
    expect(
      checked.by('a/legacy/deep/part.ts', '../../src/x/index.ts'),
    ).toBeUndefined();
  });

  it('left out, covers the whole package', () => {
    expect(repo({ ...files, 'a/monoverse.json': {} }).problems).toEqual([
      "a/src/x/index.ts:1 '../../legacy/deep/part.ts' is beside or above this file, and no door lets it through. Move it below what uses it, or open a door for it in monoverse.json.",
    ]);
  });

  it('naming a folder with no source file is a problem', () => {
    expect(
      repo({ ...files, 'a/monoverse.json': { covers: ['src', 'gone'] } })
        .problems,
    ).toEqual([
      'a/monoverse.json:2 "covers" names \'gone\', which holds no source file.',
    ]);
  });
});
