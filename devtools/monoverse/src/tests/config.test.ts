import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { areaOf, isChecked, matches, parseConfig, presets } from '../index.ts';

const parse = (json: unknown) => parseConfig(JSON.stringify(json));

const config = (json: unknown) => {
  const result = parse(json);
  if (!result.ok) throw new Error(result.error);
  return result.config;
};

const src = (area: object) => ({ areas: { src: area } });

const schema = JSON.parse(
  readFileSync(new URL('../../schema.json', import.meta.url), 'utf8'),
) as Schema;

interface Schema {
  readonly pattern: string;
  readonly items: Schema;
  readonly properties: Readonly<Record<string, Schema>>;
  readonly propertyNames: Schema;
  readonly additionalProperties: Schema;
}

const schemaAt = (...keys: readonly string[]): RegExp => {
  const areas = schema.properties.areas!;
  const found = keys.reduce<Schema>(
    (at, key) => (key === '[]' ? at.items : at.properties[key]!),
    areas.additionalProperties,
  );
  return new RegExp(
    keys.length === 0 ? areas.propertyNames.pattern : found.pattern,
  );
};

describe('parseConfig', () => {
  it('expands a preset into its rules', () => {
    expect(config({ areas: { 'src/': { preset: 'kabuki' } } })).toEqual({
      ignore: [],
      areas: [
        {
          name: 'src/',
          folder: 'src',
          rules: presets.kabuki,
          doors: [],
          exceptions: [],
          restrictions: [],
        },
      ],
    });
  });

  it("reads an area's own rules, leaving out the ones it does not name", () => {
    const read = config({
      $schema: './schema.json',
      ignore: ['**/fixtures/**'],
      areas: { '.': { rules: { imports: { doors: ['ports/*'] } } } },
    });
    expect(read.ignore).toEqual(['**/fixtures/**']);
    expect(read.areas[0]).toMatchObject({
      folder: '',
      rules: { imports: { doors: ['ports/*'] } },
    });
  });

  it('gives each area only what it names itself', () => {
    const read = config({
      areas: {
        src: {
          preset: 'default',
          doors: [{ path: 'src/core', reason: 'why' }],
        },
        'src/app': { preset: 'kabuki' },
      },
    });
    expect(read.areas.map(({ doors }) => doors.length)).toEqual([1, 0]);
    expect(read.areas.map(({ rules }) => rules)).toEqual([
      presets.default,
      presets.kabuki,
    ]);
  });

  it.each([
    [
      'both a preset and rules',
      src({ preset: 'default', rules: {} }),
      'monoverse.json "areas.src" needs exactly one of "preset" and "rules".',
    ],
    [
      'neither a preset nor rules',
      src({}),
      'monoverse.json "areas.src" needs exactly one of "preset" and "rules".',
    ],
    [
      'a key it does not know',
      { ...src({ preset: 'default' }), cycles: [] },
      'monoverse.json has "cycles", which it does not know. It knows "$schema", "ignore", "areas".',
    ],
    [
      'a key an area does not know',
      src({ preset: 'default', cycles: [] }),
      'monoverse.json has "areas.src.cycles", which it does not know. It knows "areas.src.preset", "areas.src.rules", "areas.src.doors", "areas.src.exceptions", "areas.src.restrictions".',
    ],
    [
      'a rule it does not know',
      src({ rules: { cycles: {} } }),
      'monoverse.json has "areas.src.rules.cycles", which it does not know. It knows "areas.src.rules.imports", "areas.src.rules.contracts".',
    ],
    [
      'a preset it does not know',
      src({ preset: 'toString' }),
      'monoverse.json "areas.src.preset" is "toString"; use one of "default", "kabuki".',
    ],
    ['no areas', {}, 'monoverse.json needs "areas".'],
    [
      'an empty set of areas',
      { areas: {} },
      'monoverse.json "areas" must name at least one folder.',
    ],
    [
      'an area outside the package',
      { areas: { '../other': { preset: 'default' } } },
      'monoverse.json "areas" has "../other", which is not inside the package.',
    ],
    [
      'one folder written twice',
      { areas: { src: { preset: 'default' }, './src/': { preset: 'kabuki' } } },
      'monoverse.json "areas" has "src" and "./src/", one folder.',
    ],
    [
      'imports without doors',
      src({ rules: { imports: {} } }),
      'monoverse.json "areas.src.rules.imports.doors" must be a list of strings.',
    ],
    [
      'trees that are not a list',
      src({ rules: { imports: { doors: [], trees: 'stories' } } }),
      'monoverse.json "areas.src.rules.imports.trees" must be a list of strings.',
    ],
  ])('refuses %s', (_, json, error) => {
    expect(parse(json)).toEqual({ ok: false, error });
  });

  it.each([
    ['sourceRoots', ['src']],
    ['preset', 'default'],
    ['rules', {}],
    ['doors', ['src/plugin.ts']],
    ['exceptions', []],
    ['restrictions', []],
  ])('names the new place of the old top-level key %s', (key, value) => {
    const result = parse({
      [key]: value,
      areas: { src: { preset: 'default' } },
    });
    expect(!result.ok && result.error).toContain(
      `has "${key}" at the top, where it no longer belongs.`,
    );
    expect(!result.ok && result.error).toContain('"areas": { "src": {');
  });

  it('refuses text that is not JSON', () => {
    const result = parseConfig('{ "areas": ');
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toMatch(/^monoverse.json is not JSON/);
  });
});

describe('areaOf', () => {
  const settings = config({
    areas: {
      src: { preset: 'default' },
      'src/app': { preset: 'kabuki' },
    },
  });

  it('gives a file to the area with the longest folder that holds it', () => {
    expect(areaOf(settings, 'src/app/main.ts')?.name).toBe('src/app');
    expect(areaOf(settings, 'src/apple/main.ts')?.name).toBe('src');
    expect(areaOf(settings, 'src/main.ts')?.name).toBe('src');
    expect(areaOf(settings, 'scripts/seed.ts')).toBeUndefined();
  });
});

describe('isChecked', () => {
  const settings = config({
    ignore: ['**/tests/**', '**/*.test.ts'],
    ...src({ preset: 'default' }),
  });

  it('checks a file inside an area', () => {
    expect(isChecked(settings, 'src/app/start.ts')).toBe(true);
  });

  it('skips a file in no area', () => {
    expect(isChecked(settings, 'scripts/seed.ts')).toBe(false);
    expect(isChecked(settings, 'srcs/start.ts')).toBe(false);
  });

  it('skips a file an ignore glob matches', () => {
    expect(isChecked(settings, 'src/app/tests/logic.ts')).toBe(false);
    expect(isChecked(settings, 'src/app/start.test.ts')).toBe(false);
  });

  it('checks the whole package for an area of "."', () => {
    const whole = config({ areas: { '.': { preset: 'default' } } });
    expect(isChecked(whole, 'scripts/seed.ts')).toBe(true);
  });
});

describe('what parseConfig cleans and refuses', () => {
  it('reads a file saved with a byte order mark', () => {
    expect(parseConfig('\uFEFF{"areas":{"src":{"preset":"default"}}}').ok).toBe(
      true,
    );
  });

  it('writes folders and ignore globs the way the rules match them', () => {
    const read = config({
      ignore: ['./**/tests/**', 'src/fixtures/'],
      areas: {
        './src/': {
          rules: {
            imports: {
              doors: ['./shared/', 'ports/*/'],
              trees: ['./stories/'],
            },
            contracts: { folders: ['./ports/*'], required: ['ports/*/'] },
          },
          doors: [{ path: './src/core/', reason: 'why' }],
        },
      },
    });
    expect(read.ignore).toEqual(['**/tests/**', 'src/fixtures/**']);
    expect(read.areas).toEqual([
      {
        name: './src/',
        folder: 'src',
        rules: {
          imports: { doors: ['shared', 'ports/*'], trees: ['stories'] },
          contracts: { folders: ['ports/*'], required: ['ports/*'] },
        },
        doors: [{ path: 'src/core', reason: 'why' }],
        exceptions: [],
        restrictions: [],
      },
    ]);
  });

  it('refuses an area that is empty, absolute or has a ".." anywhere, as the schema does', () => {
    for (const area of ['', '/abs', '../x', 'src/../..', 'a/../b']) {
      expect(parse({ areas: { [area]: { preset: 'default' } } }).ok).toBe(
        false,
      );
      expect(schemaAt().test(area)).toBe(false);
    }
    for (const area of ['src', '.', './src/', 'a/..b'])
      expect(schemaAt().test(area)).toBe(true);
  });

  it('never checks a declaration file', () => {
    const whole = config({ areas: { '.': { preset: 'default' } } });
    expect(isChecked(whole, 'src/types.d.ts')).toBe(false);
    expect(isChecked(whole, 'src/types.d.mts')).toBe(false);
    expect(isChecked(whole, 'src/types.ts')).toBe(true);
  });

  it('refuses a door, tree or contract folder that is empty, absolute or climbs out, as the schema does', () => {
    const doors = schemaAt('rules', 'imports', 'doors', '[]');
    const trees = schemaAt('rules', 'imports', 'trees', '[]');
    for (const folder of ['', './', '/shared', '../shared']) {
      for (const imports of [
        { doors: [folder] },
        { doors: [], trees: [folder] },
      ])
        expect(parse(src({ rules: { imports } })).ok).toBe(false);
      expect(doors.test(folder)).toBe(false);
    }
    for (const folder of ['shared', './shared/', 'services/*/contract'])
      expect(doors.test(folder)).toBe(true);
    expect(trees.source).toBe(doors.source);
  });

  it('checks an area that names a file, and never a minified file', () => {
    const named = config({
      areas: { 'index.ts': { preset: 'default' }, src: { preset: 'default' } },
    });
    expect(isChecked(named, 'index.ts')).toBe(true);
    expect(isChecked(named, 'src/vendor/lib.min.js')).toBe(false);
  });
});

describe('exceptions and restrictions', () => {
  const pass = { from: './src/cli/', to: 'src/app/*/server', reason: 'why' };

  it('reads both beside a preset, their globs written the way they are matched', () => {
    const [area] = config(
      src({
        preset: 'kabuki',
        exceptions: [pass],
        restrictions: [
          { from: 'src/**/logic/**', to: 'react', reason: 'pure' },
        ],
      }),
    ).areas;
    expect(area?.rules).toBe(presets.kabuki);
    expect(area?.exceptions).toEqual([
      { from: 'src/cli/**', to: 'src/app/*/server', reason: 'why' },
    ]);
    expect(area?.restrictions).toEqual([
      { from: 'src/**/logic/**', to: 'react', reason: 'pure' },
    ]);
  });

  it.each([
    [
      'a list that is not one',
      { exceptions: {} },
      'monoverse.json "areas.src.exceptions" must be a list.',
    ],
    [
      'an entry that is not an object',
      { restrictions: ['react'] },
      'monoverse.json "areas.src.restrictions[0]" must be an object.',
    ],
    [
      'a key it does not know',
      { exceptions: [{ ...pass, why: 'x' }] },
      'monoverse.json has "areas.src.exceptions[0].why", which it does not know. It knows "areas.src.exceptions[0].from", "areas.src.exceptions[0].to", "areas.src.exceptions[0].reason".',
    ],
    [
      'no reason',
      { exceptions: [{ from: 'src/a', to: 'src/b' }] },
      'monoverse.json "areas.src.exceptions[0].reason" must say why.',
    ],
    [
      'an empty reason',
      { restrictions: [{ ...pass, reason: '  ' }] },
      'monoverse.json "areas.src.restrictions[0].reason" must say why.',
    ],
    [
      'no "to"',
      { restrictions: [{ from: 'src', reason: 'r' }] },
      'monoverse.json "areas.src.restrictions[0].to" must be a glob.',
    ],
    [
      'a "from" outside the package',
      { exceptions: [{ ...pass, from: '../other' }] },
      'monoverse.json "areas.src.exceptions[0].from" is "../other", which is not inside the package.',
    ],
    [
      'an absolute "to"',
      { restrictions: [{ ...pass, to: '/etc' }] },
      'monoverse.json "areas.src.restrictions[0].to" is "/etc", which is not inside the package.',
    ],
    [
      'a "from" in no area',
      { exceptions: [{ ...pass, from: 'scripts/seed.ts' }] },
      'monoverse.json "areas.src.exceptions[0].from" is "scripts/seed.ts", which is not in the area "src". No area holds it.',
    ],
    [
      'a "from" wider than its area',
      { restrictions: [{ ...pass, from: '**/logic/**' }] },
      'monoverse.json "areas.src.restrictions[0].from" is "**/logic/**", which is not in the area "src". No area holds it.',
    ],
  ])('refuses %s', (_, extra, error) => {
    expect(parse(src({ preset: 'default', ...extra }))).toEqual({
      ok: false,
      error,
    });
  });

  it('refuses a "from" that another area holds, and names that area', () => {
    const app = { from: 'src/app/*.ts', to: 'src/server', reason: 'why' };
    expect(
      parse({
        areas: {
          src: { preset: 'default', exceptions: [app] },
          'src/app': { preset: 'kabuki' },
        },
      }),
    ).toEqual({
      ok: false,
      error:
        'monoverse.json "areas.src.exceptions[0].from" is "src/app/*.ts", which is not in the area "src". Move it to the area "src/app".',
    });
  });

  it('refuses the paths the schema refuses, and takes the ones it takes', () => {
    const refused = ['', '  ', '/abs', '../x', 'src/../..', 'a/../b'];
    const taken = ['src', './src/', 'react', '@effect/*', 'src/**/logic/**'];
    for (const list of ['exceptions', 'restrictions']) {
      for (const key of ['from', 'to']) {
        const pattern = schemaAt(list, '[]', key);
        const read = (path: string) =>
          parse({
            areas: {
              '.': { preset: 'default', [list]: [{ ...pass, [key]: path }] },
            },
          }).ok;
        for (const path of refused) {
          expect(pattern.test(path)).toBe(false);
          expect(read(path)).toBe(false);
        }
        for (const path of taken) {
          expect(pattern.test(path)).toBe(true);
          expect(read(path)).toBe(true);
        }
      }
      const reason = schemaAt(list, '[]', 'reason');
      expect(reason.test(' ')).toBe(false);
      expect(reason.test('why')).toBe(true);
    }
  });
});

describe('matches', () => {
  it('matches a glob, and a folder covers everything inside it', () => {
    expect(matches('src/cli/main.ts', 'src/cli')).toBe(true);
    expect(matches('src/cli/main.ts', 'src/**/*.ts')).toBe(true);
    expect(matches('src/client/main.ts', 'src/cli')).toBe(false);
  });

  it('matches a package name and its subpaths, and nothing else', () => {
    expect(matches('react', 'react')).toBe(true);
    expect(matches('react/jsx-runtime', 'react')).toBe(true);
    expect(matches('react-dom', 'react')).toBe(false);
    expect(matches('@effect/platform/Http', '@effect/*')).toBe(true);
    expect(matches('effect', '@effect/*')).toBe(false);
  });

  it('matches the folder or package itself for a glob written with a trailing slash', () => {
    const read = config(
      src({
        preset: 'default',
        restrictions: [{ from: 'src', to: 'react/', reason: 'r' }],
      }),
    );
    const to = read.areas[0]?.restrictions[0]?.to ?? '';
    expect(to).toBe('react/**');
    expect(matches('react', to)).toBe(true);
    expect(matches('react/jsx-runtime', to)).toBe(true);
    expect(matches('react-dom', to)).toBe(false);
    expect(matches('src/cli', 'src/cli/**')).toBe(true);
  });
});

describe('doors', () => {
  const reason = 'why';

  it('reads module folders and source files, each with its reason', () => {
    expect(
      config(
        src({
          preset: 'kabuki',
          doors: [
            { path: './src/core/', reason },
            { path: 'src/plugin.ts', reason },
          ],
        }),
      ).areas[0]?.doors,
    ).toEqual([
      { path: 'src/core', reason },
      { path: 'src/plugin.ts', reason },
    ]);
  });

  it.each([
    [
      'a bare path, as doors once were',
      ['src/plugin.ts'],
      'monoverse.json "areas.src.doors[0]", a door\'s { "path": …, "reason": … }, must be an object.',
    ],
    [
      'no reason',
      [{ path: 'src/core' }],
      'monoverse.json "areas.src.doors[0].reason" must say why.',
    ],
    [
      'a door outside its area',
      [{ path: 'lib/core', reason }],
      'monoverse.json "areas.src.doors[0].path" is "lib/core", which is not in the area "src". No area holds it.',
    ],
  ])('refuses %s', (_, doors, error) => {
    expect(parse(src({ preset: 'default', doors }))).toEqual({
      ok: false,
      error,
    });
  });

  it('refuses a path that is not one folder or file inside the package, as the schema does', () => {
    const pattern = schemaAt('doors', '[]', 'path');
    for (const path of ['', '.', './', '/abs', '../x', 'src/*/core']) {
      expect(
        parse({
          areas: { '.': { preset: 'default', doors: [{ path, reason }] } },
        }),
      ).toEqual({
        ok: false,
        error:
          'monoverse.json "areas...doors[0].path" must be one module folder or source file inside the package, such as "src/core" or "src/plugin.ts".',
      });
      expect(pattern.test(path)).toBe(false);
    }
    for (const path of ['src/core', './src/core/', 'src/plugin.ts'])
      expect(pattern.test(path)).toBe(true);
  });

  it('refuses doors under rules with no imports rule', () => {
    expect(
      parse(src({ rules: {}, doors: [{ path: 'src/core', reason }] })),
    ).toEqual({
      ok: false,
      error:
        'monoverse.json "areas.src" has "doors", but its rules have no imports rule to open.',
    });
  });
});
