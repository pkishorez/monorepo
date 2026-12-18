import { describe, expect, it } from 'vitest';
import { pkg, repo } from './repo.ts';

const files = {
  'a/package.json': pkg('a'),
  'a/src/x/index.ts': '',
  'a/src/x/part.ts': '',
  'a/src/x/part.test.ts': "import './part.ts';\nimport '../z/index.ts';",
  'a/src/y/index.ts': "import '../x/part.ts';",
  'a/src/z/index.ts': '',
};

describe('an exception', () => {
  it('lets one import through, with its why', () => {
    const checked = repo({
      ...files,
      'a/monoverse.json': {
        exceptions: [
          { from: 'src/y', to: 'src/x/part.ts', why: 'y wires x itself.' },
          {
            from: '**/*.test.ts',
            to: '*',
            why: 'A test reaches into what it tests.',
          },
        ],
      },
    });
    expect(checked.problems).toEqual([]);
    expect(checked.by('a/src/y/index.ts', '../x/part.ts')).toMatchObject({
      by: 'exception',
      why: 'y wires x itself.',
    });
    expect(checked.by('a/src/x/part.test.ts', '../z/index.ts')?.by).toBe(
      'exception',
    );
  });

  it('"from": "*" lets anyone import a file', () => {
    expect(
      repo({
        ...files,
        'a/src/x/part.test.ts': '',
        'a/monoverse.json': {
          exceptions: [{ from: '*', to: 'src/x/part.ts', why: 'Generated.' }],
        },
      }).problems,
    ).toEqual([]);
  });

  it('that lets nothing through is a problem', () => {
    expect(
      repo({
        ...files,
        'a/src/x/part.test.ts': '',
        'a/src/y/index.ts': '',
        'a/monoverse.json': {
          exceptions: [{ from: 'src/y', to: 'src/x/part.ts', why: 'Old.' }],
        },
      }).problems,
    ).toEqual([
      "a/monoverse.json:4 The exception from 'src/y' to 'src/x/part.ts' lets nothing through. Remove it.",
    ]);
  });
});
