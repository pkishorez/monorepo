import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkProject } from '../index.ts';

const made: string[] = [];
afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true });
});

const check = (
  areas: object,
  sources: Readonly<Record<string, readonly string[] | string>>,
) => {
  const root = mkdtempSync(join(tmpdir(), 'monoverse-areas-'));
  made.push(root);
  const texts: Readonly<Record<string, string>> = {
    'package.json': '{}',
    'monoverse.json': JSON.stringify({ ignore: ['**/tests/**'], areas }),
    ...Object.fromEntries(
      Object.entries(sources).map(([file, given]) => [
        file,
        typeof given === 'string'
          ? given
          : given.map((to) => `import '${to}';\n`).join(''),
      ]),
    ),
  };
  for (const [file, text] of Object.entries(texts)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), text);
  }
  const [report] = checkProject({ root, files: Object.keys(texts) });
  if (report?.result._tag !== 'Checked')
    throw new Error(JSON.stringify(report?.result));
  return report.result;
};

const told = ({ violations }: ReturnType<typeof check>) =>
  violations.map(({ kind, file }) => `${kind} ${file}`);

const reason = 'why';
const plain = { preset: 'default' };

describe('areas', () => {
  const both = { src: plain, 'src/app': { preset: 'kabuki' } };

  it('opens the doors of the area that holds the target, and nothing else', () => {
    expect(
      told(
        check(both, {
          'src/shared/index.ts': [],
          'src/server/index.ts': [],
          'src/app/index.ts': ['../shared/index.ts'],
          'src/app/view/index.ts': ['../../server/index.ts'],
          'src/app/lib/shared/index.ts': [],
          'src/app/lib/user/index.ts': ['../shared/index.ts'],
        }),
      ),
    ).toEqual(['door src/app/lib/user/index.ts', 'door src/app/view/index.ts']);
  });

  it('keeps imports below a file open, into another area too', () => {
    const { violations } = check(both, {
      'src/main.ts': ['./app/index.ts', './app/part.ts'],
      'src/app/index.ts': [],
      'src/app/part.ts': [],
    });
    expect(violations.map(({ kind, to }) => [kind, to])).toEqual([
      ['inside', 'src/app/part.ts'],
    ]);
  });

  it('checks no file outside every area, and finds no door there', () => {
    expect(
      told(
        check(
          { src: plain },
          {
            'lib/shared/index.ts': [],
            'lib/a/index.ts': ['../../src/b/part.ts'],
            'src/a/index.ts': ['../../lib/shared/index.ts'],
            'src/b/index.ts': [],
            'src/b/part.ts': [],
          },
        ),
      ),
    ).toEqual(['door src/a/index.ts']);
  });

  it('judges a contract by the rules of the area its file is in', () => {
    const value = 'export const value = 1;\n';
    expect(
      told(
        check(both, {
          'src/api/contract/index.ts': value,
          'src/app/api/contract/index.ts': value,
          'src/app/services/db/contract/index.ts': value,
          'src/services/db/index.ts': value,
          'src/app/services/rows/index.ts': value,
        }),
      ),
    ).toEqual([
      'contract src/api/contract/index.ts',
      'contract src/app/services/db/contract/index.ts',
      'contract src/app/services/rows/index.ts',
    ]);
  });

  it("takes exceptions and restrictions from the importer's area alone", () => {
    const result = check(
      {
        src: {
          ...plain,
          exceptions: [{ from: 'src/**', to: 'src/server', reason }],
          restrictions: [{ from: 'src/**', to: 'react', reason }],
        },
        'src/app': plain,
      },
      {
        'src/server/index.ts': [],
        'src/cli/index.ts': ['../server/index.ts', 'react'],
        'src/app/index.ts': ['../server/index.ts', 'react'],
      },
    );
    expect(told(result)).toEqual([
      'door src/app/index.ts',
      'restriction src/cli/index.ts',
    ]);
  });
});

describe('presets', () => {
  it('default opens shared/ and contract/, and holds a contract/ to its rule', () => {
    expect(
      told(
        check(
          { src: plain },
          {
            'src/shared/index.ts': [],
            'src/contract/index.ts':
              "import { Context, Schema } from 'effect';\nexport class Db extends Context.Service<Db>()('Db') {}\nexport class Lost extends Schema.TaggedError<Lost>()('Lost', {}) {}\nexport type Row = string;\n",
            'src/a/index.ts': ['../shared/index.ts', '../contract/index.ts'],
            'src/b/contract/index.ts': 'export const loose = 1;\n',
          },
        ),
      ),
    ).toEqual(['contract src/b/contract/index.ts']);
  });

  const contract = (source: string) =>
    check({ src: plain }, { 'src/contract/index.ts': `${source}\n` })
      .violations;

  it.each([
    'export class PluginError extends Error {}',
    'export class PluginError extends Error {\n  constructor(readonly code: string) {\n    super(code);\n  }\n}',
    "export const PLUGIN_NAME = 'Haptics';",
    "export const PLUGIN_NAME = 'Haptics' as const;",
    "export const PLUGIN_NAME: string = 'Haptics', OTHER = `Other`;",
  ])('a contract/ may hold %s', (source) => {
    expect(contract(source)).toEqual([]);
  });

  it.each([
    'export class Loose {}',
    'export class Loose extends Base {}',
    'export class Loose extends errors.Error {}',
    'export const LIMIT = 3;',
    'export const NAMES = { haptics: "Haptics" };',
    "export const NAMES = ['Haptics'];",
    "export const PLUGIN_NAME = 'Haptics', LIMIT = 3;",
    'export const PLUGIN_NAME = `${prefix}Haptics`;',
    "export const PLUGIN_NAME = 'Hap' + 'tics';",
    'export const nameOf = () => "Haptics";',
    'export function nameOf() {}',
    "export let PLUGIN_NAME = 'Haptics';",
    "export default 'Haptics';",
  ])('a contract/ may not hold %s', (source) => {
    expect(contract(source).map(({ kind }) => kind)).toEqual(['contract']);
  });

  it('says what a contract/ may export', () => {
    expect(contract('export const LIMIT = 3;')[0]?.message).toBe(
      'src/contract exports a variable that is not a const holding a plain fixed string. A contract exports only Context.Service, error classes and plain fixed strings as values, and everything else as types.',
    );
  });

  describe.each([
    ['an app', 'src'],
    ['a feature', 'src/shop'],
  ])('kabuki opens replica/ at the root of %s', (_, root) => {
    const kabuki = { src: { preset: 'kabuki' } };

    it('to every Actor below that root, and to nothing outside it', () => {
      const result = check(kabuki, {
        [`${root}/replica/index.ts`]: [],
        [`${root}/actor-a/logic/shared/index.ts`]: [
          '../../../replica/index.ts',
        ],
        [`${root}/actor-a/children/actor-b/logic/shared/index.ts`]: [
          '../../../../../replica/index.ts',
        ],
      });
      expect(told(result)).toEqual([]);
      expect(result.doors).toEqual(expect.arrayContaining([`${root}/replica`]));
      expect(result.excepted).toHaveLength(2);
    });

    it('keeps its files private, all but the index file', () => {
      expect(
        told(
          check(kabuki, {
            [`${root}/replica/index.ts`]: ['./tasks.ts'],
            [`${root}/replica/tasks.ts`]: [],
            [`${root}/actor-a/index.ts`]: ['../replica/tasks.ts'],
          }),
        ),
      ).toEqual([`door ${root}/actor-a/index.ts`]);
    });

    it('which reads a Service contract, and no real/, React, Actor or storage', () => {
      const replica = (to: string) =>
        told(
          check(kabuki, {
            'src/services/app/contract/index.ts': [],
            'src/services/app/real/index.ts': [],
            [`${root}/services/api/contract/index.ts`]: [],
            [`${root}/services/api/real/index.ts`]: [],
            [`${root}/actor-a/index.ts`]: [],
            [`${root}/actor-a/logic/shared/index.ts`]: [],
            [`${root}/replica/index.ts`]: [to],
          }),
        );
      const up = root === 'src' ? '..' : '../..';
      for (const allowed of [
        `${up}/services/app/contract/index.ts`,
        '../services/api/contract/index.ts',
        '@kestack/replica-toolkit',
        '@kestack/replica-toolkit/std-toolkit',
      ])
        expect([allowed, replica(allowed)]).toEqual([allowed, []]);
      for (const refused of [
        `${up}/services/app/real/index.ts`,
        '../services/api/real/index.ts',
        '../actor-a/index.ts',
        '../actor-a/logic/shared/index.ts',
      ])
        expect([refused, replica(refused)]).toEqual([
          refused,
          [`door ${root}/replica/index.ts`],
        ]);
      for (const refused of [
        'react',
        'react/jsx-runtime',
        '@kestack/replica-toolkit/opfs',
        '@kestack/replica-toolkit/idb',
        '@kestack/replica-toolkit/memory',
      ])
        expect([refused, replica(refused)]).toEqual([
          refused,
          [`restriction ${root}/replica/index.ts`],
        ]);
    });
  });

  it("kabuki keeps a feature's replica/ from the app and from other features", () => {
    expect(
      told(
        check(
          { src: { preset: 'kabuki' } },
          {
            'src/replica/index.ts': [],
            'src/shop/replica/index.ts': ['../../replica/index.ts'],
            'src/blog/actor-blog/index.ts': ['../../shop/replica/index.ts'],
            'src/actor-app/index.ts': ['../shop/replica/index.ts'],
          },
        ),
      ),
    ).toEqual([
      'door src/actor-app/index.ts',
      'door src/blog/actor-blog/index.ts',
    ]);
  });

  it('kabuki refuses a replica/ inside an Actor', () => {
    expect(
      told(
        check(
          { src: { preset: 'kabuki' } },
          {
            'src/shop/actor-shop/replica/index.ts': [],
            'src/shop/actor-shop/logic/shared/index.ts': [
              '../../replica/index.ts',
            ],
          },
        ),
      ),
    ).toEqual(['restriction src/shop/actor-shop/logic/shared/index.ts']);
  });

  it('kabuki lets a Service named replica pick a storage', () => {
    expect(
      told(
        check(
          { src: { preset: 'kabuki' } },
          {
            'src/services/replica/contract/index.ts': [],
            'src/services/replica/real/index.ts': [
              '@kestack/replica-toolkit/opfs',
            ],
            'src/main.ts': [
              './services/replica/real/index.ts',
              '@kestack/replica-toolkit/memory',
            ],
          },
        ),
      ),
    ).toEqual([]);
  });

  it('kabuki refuses react in logic/ of its area, and is never stale', () => {
    const kabuki = { 'src/app': { preset: 'kabuki' } };
    expect(
      told(
        check(
          { src: plain, ...kabuki },
          {
            'src/app/actor-x/logic/index.ts': ['react/jsx-runtime'],
            'src/app/actor-x/view/index.ts': ['react'],
            'src/app/logic/index.ts': ['react'],
            'src/logic/index.ts': ['react'],
          },
        ),
      ),
    ).toEqual([
      'restriction src/app/actor-x/logic/index.ts',
      'restriction src/app/logic/index.ts',
    ]);
    expect(told(check(kabuki, { 'src/app/start.ts': [] }))).toEqual([]);
  });
});

describe('named doors', () => {
  const doors = [
    { path: 'src/core/actor', reason: 'Every part is built on Actors.' },
    { path: 'src/plugin.ts', reason },
  ];

  it("let imports through with their reason, and are listed as the package's doors", () => {
    const {
      violations,
      excepted,
      doors: listed,
    } = check(
      { src: { ...plain, doors } },
      {
        'src/plugin.ts': [],
        'src/core/actor/index.ts': [],
        'src/core/engine/index.ts': ['../actor/index.ts', '../../plugin.ts'],
      },
    );
    expect(violations).toEqual([]);
    expect(excepted.map(({ by, message }) => [by, message])).toEqual([
      [
        'door',
        "'../actor/index.ts' is beside or above this file, and comes in through the door src/core/actor: Every part is built on Actors.",
      ],
      [
        'door',
        "'../../plugin.ts' is beside or above this file, and comes in through the door src/plugin.ts: why",
      ],
    ]);
    expect(listed).toEqual(['src/core/actor', 'src/plugin.ts']);
  });

  it('are a problem when no import needs them', () => {
    const { violations } = check(
      { src: { ...plain, doors } },
      {
        'src/plugin.ts': [],
        'src/start.ts': ['./core/actor/index.ts', './plugin.ts'],
        'src/core/actor/index.ts': [],
        'src/core/tests/actor.ts': ['../actor/index.ts'],
      },
    );
    expect(violations.map(({ kind, message }) => [kind, message])).toEqual([
      [
        'unused-door',
        'No import needs the door \'src/core/actor\'. Remove it, or fix its "path".',
      ],
      [
        'unused-door',
        'No import needs the door \'src/plugin.ts\'. Remove it, or fix its "path".',
      ],
    ]);
  });
});

describe('cycles', () => {
  const open = (...paths: readonly string[]) => ({
    src: { ...plain, doors: paths.map((path) => ({ path, reason })) },
  });
  const cycles = (result: ReturnType<typeof check>) =>
    result.violations
      .filter(({ kind }) => kind === 'cycle')
      .map(({ message }) => /cycle: (.*)\. Move/.exec(message)?.[1]);

  it('are told once, with their path, between two doors', () => {
    const result = check(open('src/a', 'src/b'), {
      'src/a/index.ts': [],
      'src/a/one.ts': ['../b/index.ts'],
      'src/b/index.ts': ['../a/index.ts'],
    });
    expect(cycles(result)).toEqual(['src/a → src/b → src/a']);
    expect(result.violations[0]).toMatchObject({
      file: 'src/a/one.ts',
      line: 1,
      column: 8,
      to: 'src/b/index.ts',
      specifier: '../b/index.ts',
    });
  });

  it('are told through a child, and no exception lifts them', () => {
    expect(
      cycles(
        check(
          {
            src: {
              ...plain,
              doors: [{ path: 'src/b', reason }],
              exceptions: [{ from: 'src/b/', to: 'src/a/index.ts', reason }],
            },
          },
          {
            'src/a/index.ts': ['../b/index.ts'],
            'src/b/index.ts': ['./child/index.ts'],
            'src/b/child/index.ts': ['../../a/index.ts'],
          },
        ),
      ),
    ).toEqual(['src/a → src/b → src/b/child → src/a']);
  });

  it('are told across areas', () => {
    expect(
      cycles(
        check(
          {
            src: { ...plain, doors: [{ path: 'src/lib', reason }] },
            'src/app': {
              preset: 'kabuki',
              doors: [{ path: 'src/app', reason }],
            },
          },
          {
            'src/lib/index.ts': ['../app/index.ts'],
            'src/app/index.ts': ['../lib/index.ts'],
          },
        ),
      ),
    ).toEqual(['src/lib → src/app → src/lib']);
  });

  it('are a child importing its parent back through a door', () => {
    const result = check(open('src/a'), {
      'src/a/index.ts': ['./child/index.ts'],
      'src/a/child/index.ts': ['../index.ts'],
    });
    expect(cycles(result)).toEqual(['src/a/child → src/a → src/a/child']);
    expect(result.violations[0]).toMatchObject({
      file: 'src/a/child/index.ts',
      to: 'src/a/index.ts',
    });
  });

  it('are a child importing its parent, which uses the child from another file', () => {
    expect(
      cycles(
        check(
          { src: { preset: 'kabuki' } },
          {
            'src/logic/shared/index.ts': [],
            'src/logic/shared/fold.ts': ['./selectors/index.ts'],
            'src/logic/shared/selectors/index.ts': ['../index.ts'],
          },
        ),
      ),
    ).toEqual([
      'src/logic/shared/selectors → src/logic/shared → src/logic/shared/selectors',
    ]);
  });

  it('are a grandchild importing an ancestor an exception lets through', () => {
    expect(
      cycles(
        check(
          {
            src: {
              ...plain,
              exceptions: [
                { from: 'src/a/b/c/', to: 'src/a/index.ts', reason },
              ],
            },
          },
          {
            'src/a/index.ts': ['./b/index.ts'],
            'src/a/b/index.ts': ['./c/index.ts'],
            'src/a/b/c/index.ts': ['../../index.ts'],
          },
        ),
      ),
    ).toEqual(['src/a/b/c → src/a → src/a/b → src/a/b/c']);
  });

  it('are a file above that uses the module importing it, not one that only sits beside its user', () => {
    const uses = (plugin: readonly string[]) =>
      cycles(
        check(open('src/plugin.ts'), {
          'src/plugin.ts': plugin,
          'src/main.ts': ['./ui/index.ts', './plugin.ts'],
          'src/ui/index.ts': ['../plugin.ts'],
        }),
      );
    expect(uses(['./ui/index.ts'])).toEqual([
      'src/ui → src/plugin.ts → src/ui',
    ]);
    expect(uses([])).toEqual([]);
  });

  it('are not siblings that only share a parent importing both', () => {
    expect(
      cycles(
        check(open('src/p/a', 'src/plugin.ts'), {
          'src/plugin.ts': [],
          'src/start.ts': ['./p/index.ts'],
          'src/p/index.ts': ['./a/index.ts', './b/index.ts'],
          'src/p/a/index.ts': ['../../plugin.ts'],
          'src/p/b/index.ts': ['../a/index.ts'],
        }),
      ),
    ).toEqual([]);
  });

  it("are not an Actor's stories/, a tree of their own", () => {
    expect(
      told(
        check(
          { src: { preset: 'kabuki' } },
          {
            'src/actor-x/index.ts': ['./children/actor-y/index.ts'],
            'src/actor-x/stories/index.ts': [
              '../index.ts',
              '../children/actor-y/stories/index.ts',
            ],
            'src/actor-x/children/actor-y/index.ts': [],
            'src/actor-x/children/actor-y/stories/index.ts': ['../index.ts'],
          },
        ),
      ),
    ).toEqual([]);
  });
});

describe('warnings', () => {
  const sources = {
    'src/a/index.ts': [],
    'src/b/index.ts': [],
    'src/c/index.ts': [],
    'src/d/index.ts': [],
    'src/shared/index.ts': [],
    'src/user/index.ts': [
      '../a/index.ts',
      '../b/index.ts',
      '../c/index.ts',
      '../d/index.ts',
      '../shared/index.ts',
    ],
  };
  const naming = (doors: readonly string[], to: string) => ({
    src: {
      ...plain,
      doors: doors.map((path) => ({ path, reason })),
      exceptions: [{ from: 'src/user', to, reason }],
    },
  });

  it('count named doors and exceptions together, past three', () => {
    const three = check(naming(['src/a', 'src/b'], 'src/{c,d}'), sources);
    expect([three.violations, three.warnings]).toEqual([[], []]);
    const four = check(naming(['src/a', 'src/b', 'src/c'], 'src/d'), sources);
    expect(four.violations).toEqual([]);
    expect(four.warnings).toEqual([
      {
        kind: 'loose',
        file: 'monoverse.json',
        line: 1,
        column: 42,
        message: expect.stringMatching(
          /^The area 'src' names 4 doors and exceptions/,
        ),
      },
    ]);
  });

  it('count each area by itself, and say which one', () => {
    const named = (parts: readonly string[]) => {
      const areas = ['src/core', 'src/web'];
      return check(
        Object.fromEntries(
          areas.map((area) => [
            area,
            {
              ...plain,
              doors: parts.map((part) => ({ path: `${area}/${part}`, reason })),
            },
          ]),
        ),
        Object.fromEntries(
          areas.flatMap((area) => [
            ...parts.map((part) => [`${area}/${part}/index.ts`, []] as const),
            [
              `${area}/user/index.ts`,
              parts.map((part) => `../${part}/index.ts`),
            ] as const,
          ]),
        ),
      );
    };
    const two = named(['a', 'b']);
    expect([two.violations, two.warnings]).toEqual([[], []]);
    const four = named(['a', 'b', 'c', 'd']);
    expect(four.violations).toEqual([]);
    expect(four.warnings.map(({ message }) => message.slice(0, 22))).toEqual([
      "The area 'src/core' na",
      "The area 'src/web' nam",
    ]);
  });
});
