import { describe, expect, it } from 'vitest';
import { pkg, repo } from './repo.ts';

const contracts = pkg('@k/contracts', {
  exports: {
    './cloud/launcher': './src/cloud/launcher.ts',
    './open': './src/open.ts',
  },
});

const world = (
  guests: object,
  more: Readonly<Record<string, string | object>> = {},
) =>
  repo({
    'contracts/package.json': contracts,
    'contracts/monoverse.json': { exports: guests },
    'contracts/src/cloud/launcher.ts': '',
    'contracts/src/open.ts': '',
    'launcher/package.json': pkg('@k/launcher'),
    'launcher/src/index.ts':
      "import '@k/contracts/cloud/launcher';\nimport '@k/contracts/open';",
    'hub/package.json': pkg('@k/hub'),
    'hub/src/index.ts': "import '@k/contracts/cloud/launcher';",
    ...more,
  });

describe('an export with a guest list', () => {
  it('lets in only the packages it names, even ones with no monoverse.json', () => {
    expect(
      world({
        './cloud/launcher': {
          for: ['@k/launcher'],
          why: 'Only the Launcher asks Cloud this.',
        },
      }).problems,
    ).toEqual([
      "hub/src/index.ts:1 '@k/contracts/cloud/launcher' is for @k/launcher, not @k/hub. Only the Launcher asks Cloud this. See contracts/monoverse.json.",
    ]);
  });

  it('can name one folder of a package', () => {
    expect(
      world({ './cloud/launcher': ['@k/launcher', '@k/hub/src/ui'] }).problems,
    ).toEqual([
      "hub/src/index.ts:1 '@k/contracts/cloud/launcher' is for @k/launcher, @k/hub/src/ui, not @k/hub. See contracts/monoverse.json.",
    ]);
    expect(
      world({ './cloud/launcher': ['@k/launcher', '@k/hub/src'] }).problems,
    ).toEqual([]);
  });

  it('records a guest it let in, for a package that has its own monoverse.json', () => {
    const checked = world(
      { './cloud/launcher': { for: ['@k/*'], why: 'Every part.' } },
      { 'launcher/monoverse.json': {} },
    );
    expect(checked.problems).toEqual([]);
    expect(
      checked.by('launcher/src/index.ts', '@k/contracts/cloud/launcher'),
    ).toMatchObject({
      by: 'guest',
      why: 'Every part.',
    });
  });

  it('must be one of package.json "exports", and name packages that exist', () => {
    expect(world({ './nope': '*', './open': ['@k/gone'] }).problems).toEqual([
      'contracts/monoverse.json:3 "exports"."./nope" is not in package.json "exports" (./cloud/launcher, ./open).',
      'contracts/monoverse.json:4 "exports"."./open" names \'@k/gone\', and no package in the workspace has that name.',
      "launcher/src/index.ts:2 '@k/contracts/open' is for @k/gone, not @k/launcher. See contracts/monoverse.json.",
    ]);
  });
});

describe('another package', () => {
  it('is never reached into by a relative path', () => {
    expect(
      repo({
        'a/package.json': pkg('a'),
        'a/monoverse.json': {},
        'a/src/index.ts': "import '../../b/src/index.ts';",
        'b/package.json': pkg('b'),
        'b/src/index.ts': '',
      }).problems,
    ).toEqual([
      "a/src/index.ts:1 '../../b/src/index.ts' reaches into b, another package. Import it by its package name, through its exports.",
    ]);
  });
});
