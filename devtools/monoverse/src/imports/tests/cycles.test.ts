import { describe, expect, it } from 'vitest';
import { pkg, repo } from './repo.ts';

describe('a cycle', () => {
  it('is a problem, whatever doors let its imports through', () => {
    expect(
      repo({
        'a/package.json': pkg('a'),
        'a/monoverse.json': { folders: { 'src/x': '*', 'src/y': '*' } },
        'a/src/x/index.ts': "import '../y/index.ts';",
        'a/src/y/index.ts': "import '../x/index.ts';",
      }).problems,
    ).toEqual([
      "a/src/x/index.ts:1 '../y/index.ts' closes a cycle: src/x → src/y → src/x. Move what they share below one of them, or into a door that imports neither.",
    ]);
  });

  it('leaves out an import an exception lets through', () => {
    expect(
      repo({
        'a/package.json': pkg('a'),
        'a/monoverse.json': {
          folders: { 'src/x': '*' },
          exceptions: [
            {
              from: '**/tests/**',
              to: '*',
              why: 'A test reaches into what it tests.',
            },
          ],
        },
        'a/src/x/index.ts': '',
        'a/src/x/tests/page.ts': "import '../../y/index.ts';",
        'a/src/y/index.ts': "import '../x/index.ts';",
      }).problems,
    ).toEqual([]);
  });
});
