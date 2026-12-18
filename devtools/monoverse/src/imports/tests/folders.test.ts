import { describe, expect, it } from 'vitest';
import { pkg, repo } from './repo.ts';

const a = (
  config: object,
  files: Readonly<Record<string, string>>,
): ReturnType<typeof repo> =>
  repo({
    'a/package.json': pkg('a'),
    'a/monoverse.json': config,
    ...Object.fromEntries(
      Object.entries(files).map(([file, text]) => [`a/${file}`, text]),
    ),
  });

describe('a parent imports its children', () => {
  it('imports any file of its own folder, and the index file of any folder below', () => {
    const checked = a(
      {},
      {
        'src/index.ts':
          "import './util.ts';\nimport './x/index.ts';\nimport './x/y/index.ts';",
        'src/util.ts': '',
        'src/x/index.ts': '',
        'src/x/y/index.ts': '',
      },
    );
    expect(checked.problems).toEqual([]);
    expect(checked.by('a/src/index.ts', './util.ts')?.by).toBe('same');
    expect(checked.by('a/src/index.ts', './x/y/index.ts')?.by).toBe('child');
  });

  it('never reaches inside a child, past its index file', () => {
    expect(
      a(
        {},
        {
          'src/index.ts': "import './x/part.ts';",
          'src/x/index.ts': '',
          'src/x/part.ts': '',
        },
      ).problems,
    ).toEqual([
      "a/src/index.ts:1 './x/part.ts' reaches inside src/x. Import its index file, or open a door for it in monoverse.json.",
    ]);
  });

  it('never imports beside or above itself without a door', () => {
    expect(
      a(
        {},
        {
          'src/x/index.ts': "import '../y/index.ts';",
          'src/y/index.ts': '',
        },
      ).problems,
    ).toEqual([
      "a/src/x/index.ts:1 '../y/index.ts' is beside or above this file, and no door lets it through. Move it below what uses it, or open a door for it in monoverse.json.",
    ]);
  });
});

describe('a door', () => {
  const tree = {
    'src/shared/index.ts': '',
    'src/x/index.ts': "import '../shared/index.ts';",
    'src/y/deep/index.ts': "import '../../shared/index.ts';",
    'src/y/index.ts': "import './deep/index.ts';",
  };

  it('"*" opens it to the folders beside it and everything inside them', () => {
    const checked = a({ folders: { 'src/shared': '*' } }, tree);
    expect(checked.problems).toEqual([]);
    expect(
      checked.by('a/src/y/deep/index.ts', '../../shared/index.ts')?.by,
    ).toBe('door');
  });

  it('is never open to its own children: they would import their parent', () => {
    expect(
      a(
        { folders: { 'src/shared': '*' } },
        {
          'src/shared/index.ts': "import './inner/index.ts';",
          'src/shared/inner/index.ts': "import '../index.ts';",
          'src/x/index.ts': "import '../shared/index.ts';",
        },
      ).problems,
    ).toEqual([
      "a/src/shared/inner/index.ts:1 '../index.ts' is beside or above this file, and no door lets it through. Move it below what uses it, or open a door for it in monoverse.json.",
    ]);
  });

  it('a list opens it to those folders only, with its why', () => {
    const checked = a(
      {
        folders: { 'src/shared': { for: ['src/y'], why: 'Only y needs it.' } },
      },
      tree,
    );
    expect(checked.problems).toEqual([
      "a/src/x/index.ts:1 '../shared/index.ts' is beside or above this file, and no door lets it through. Move it below what uses it, or open a door for it in monoverse.json.",
    ]);
    expect(
      checked.by('a/src/y/deep/index.ts', '../../shared/index.ts'),
    ).toMatchObject({
      by: 'door',
      why: 'Only y needs it.',
    });
  });

  it('a list entry starting with . is a folder seen from the door', () => {
    expect(
      a(
        { folders: { 'src/**/services/*/contract': ['../../..'] } },
        {
          'src/f/services/s/contract/index.ts': '',
          'src/f/services/s/index.ts': '',
          'src/f/actor/index.ts': "import '../services/s/contract/index.ts';",
          'src/g/index.ts': "import '../f/services/s/contract/index.ts';",
        },
      ).problems,
    ).toEqual([
      "a/src/g/index.ts:1 '../f/services/s/contract/index.ts' is beside or above this file, and no door lets it through. Move it below what uses it, or open a door for it in monoverse.json.",
    ]);
  });

  it('lets the folders directly inside it import each other', () => {
    expect(
      a(
        { folders: { 'src/shared': '*' } },
        {
          'src/shared/tree/index.ts': '',
          'src/shared/source/index.ts': "import '../tree/index.ts';",
          'src/x/index.ts': "import '../shared/source/index.ts';",
        },
      ).problems,
    ).toEqual([]);
  });

  it('opens the index files of the folders directly inside it', () => {
    expect(
      a(
        { folders: { 'src/shared': '*' } },
        {
          'src/shared/tree/index.ts': '',
          'src/x/index.ts': "import '../shared/tree/index.ts';",
        },
      ).problems,
    ).toEqual([]);
  });

  it('can be one source file', () => {
    expect(
      a(
        { folders: { 'src/plugin.ts': '*' } },
        {
          'src/plugin.ts': '',
          'src/x/index.ts': "import '../plugin.ts';",
        },
      ).problems,
    ).toEqual([]);
  });

  it('that lets nothing through, or matches nothing, is a problem', () => {
    expect(
      a(
        { folders: { 'src/shared': '*', 'src/gone': '*' } },
        { 'src/shared/index.ts': '' },
      ).problems,
    ).toEqual([
      'a/monoverse.json:3 "folders"."src/shared" lets nothing through: no import comes in by it. Remove it.',
      'a/monoverse.json:4 "folders"."src/gone" matches no folder with an index file, and no source file.',
    ]);
  });
});
