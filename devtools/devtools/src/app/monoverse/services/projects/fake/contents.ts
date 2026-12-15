import type {
  Import,
  PackageContents,
} from '../../../server/rpc/project/contract/index.js';

const unchecked = { _tag: 'Unchecked' as const };

const under = (
  base: string,
  folders: Readonly<Record<string, ReadonlyArray<string>>>,
) =>
  Object.entries(folders).flatMap(([folder, names]) =>
    names.map((name) =>
      [base, folder, name].filter((part) => part !== '').join('/'),
    ),
  );

const pairs = (
  base: string,
  imports: ReadonlyArray<readonly [string, string]>,
): ReadonlyArray<Import> =>
  imports.map(([from, to]) => [`${base}/${from}`, `${base}/${to}`]);

const HUB = 'apps/connect/hub';
const CLOUD = 'apps/connect/cloud';

const hub: PackageContents = {
  path: HUB,
  files: under(HUB, {
    '': ['README.md', 'monoverse.json', 'package.json', 'vite.config.ts'],
    public: ['icon.png'],
    src: ['app.tsx', 'fake.ts', 'styles.css'],
    'src/actor-device': ['actor.tsx', 'index.ts'],
    'src/actor-device/logic': ['updates.ts', 'workers.ts'],
    'src/actor-device/logic/shared': ['index.ts', 'shape.ts'],
    'src/actor-device/view': ['index.ts', 'view.tsx'],
    'src/actor-device/stories': ['index.ts'],
    'src/actor-device/children/actor-account': ['actor.tsx', 'index.ts'],
    'src/actor-device/children/actor-account/logic': ['updates.ts'],
    'src/actor-device/children/actor-account/view': ['view.tsx'],
    'src/services/accounts/contract': ['index.ts'],
    'src/services/accounts/fake': ['index.ts'],
    'src/services/accounts/real': ['index.ts'],
    'src/services/network/contract': ['index.ts'],
    'src/services/network/real': ['index.ts', 'probe.ts'],
  }),
  areas: [`${HUB}/src`],
  imports: pairs(`${HUB}/src`, [
    ['app.tsx', 'actor-device/index.ts'],
    ['app.tsx', 'services/accounts/real/index.ts'],
    ['app.tsx', 'services/network/real/index.ts'],
    ['fake.ts', 'actor-device/stories/index.ts'],
    ['fake.ts', 'services/accounts/fake/index.ts'],
    ['actor-device/index.ts', 'actor-device/actor.tsx'],
    ['actor-device/actor.tsx', 'actor-device/logic/updates.ts'],
    ['actor-device/actor.tsx', 'actor-device/logic/workers.ts'],
    ['actor-device/actor.tsx', 'actor-device/view/index.ts'],
    ['actor-device/actor.tsx', 'actor-device/children/actor-account/index.ts'],
    ['actor-device/logic/updates.ts', 'actor-device/logic/shared/index.ts'],
    ['actor-device/logic/workers.ts', 'actor-device/logic/shared/index.ts'],
    ['actor-device/logic/workers.ts', 'services/accounts/contract/index.ts'],
    ['actor-device/logic/workers.ts', 'services/network/contract/index.ts'],
    [
      'actor-device/logic/shared/index.ts',
      'actor-device/logic/shared/shape.ts',
    ],
    ['actor-device/view/index.ts', 'actor-device/view/view.tsx'],
    ['actor-device/view/view.tsx', 'actor-device/logic/shared/index.ts'],
    ['actor-device/stories/index.ts', 'actor-device/index.ts'],
    [
      'actor-device/children/actor-account/index.ts',
      'actor-device/children/actor-account/actor.tsx',
    ],
    [
      'actor-device/children/actor-account/actor.tsx',
      'actor-device/children/actor-account/logic/updates.ts',
    ],
    [
      'actor-device/children/actor-account/actor.tsx',
      'actor-device/children/actor-account/view/view.tsx',
    ],
    [
      'actor-device/children/actor-account/logic/updates.ts',
      'services/accounts/contract/index.ts',
    ],
    [
      'actor-device/children/actor-account/view/view.tsx',
      'actor-device/view/view.tsx',
    ],
    [
      'actor-device/children/actor-account/view/view.tsx',
      'services/network/real/probe.ts',
    ],
    ['services/accounts/fake/index.ts', 'services/accounts/contract/index.ts'],
    ['services/accounts/real/index.ts', 'services/accounts/contract/index.ts'],
    ['services/accounts/real/index.ts', 'services/network/contract/index.ts'],
    ['services/network/real/index.ts', 'services/network/contract/index.ts'],
    ['services/network/real/index.ts', 'services/network/real/probe.ts'],
  ]),
  check: {
    _tag: 'Checked',
    violations: [
      {
        from: `${HUB}/src/actor-device/children/actor-account/view/view.tsx`,
        to: `${HUB}/src/services/network/real/probe.ts`,
        line: 4,
        column: 1,
        reason: 'inside',
        message:
          'services/network/real/probe.ts is private to services/network/real: import its contract instead.',
      },
      {
        from: `${HUB}/src/actor-device/children/actor-account/view/view.tsx`,
        to: `${HUB}/src/actor-device/view/view.tsx`,
        line: 5,
        column: 1,
        reason: 'door',
        message:
          'actor-device/view is above this file and is not a door: move what is shared to view/shared.',
      },
    ],
    warnings: [
      {
        from: `${HUB}/monoverse.json`,
        line: 1,
        column: 1,
        message: '9 exceptions are named here: consider fewer, wider doors.',
      },
    ],
    excepted: [
      {
        from: `${HUB}/src/services/accounts/real/index.ts`,
        to: `${HUB}/src/services/network/contract/index.ts`,
        line: 3,
        column: 1,
        by: 'door',
        message: 'services/network/contract is a door.',
      },
      {
        from: `${HUB}/src/fake.ts`,
        to: `${HUB}/src/services/accounts/fake/index.ts`,
        line: 2,
        column: 1,
        by: 'exception',
        message: 'The fake entry may build fakes.',
      },
    ],
    doors: [
      `${HUB}/src/services/accounts/contract`,
      `${HUB}/src/services/network/contract`,
      `${HUB}/src/actor-device/logic/shared`,
    ],
  },
};

const cloudFeatures = [
  'accounts',
  'agents',
  'billing',
  'computers',
  'databases',
  'devices',
  'files',
  'invites',
  'pages',
  'plugins',
  'sessions',
  'versions',
];

const cloud: PackageContents = {
  path: CLOUD,
  files: under(CLOUD, {
    '': ['README.md', 'monoverse.json', 'package.json', 'wrangler.jsonc'],
    src: ['index.ts', 'worker.ts'],
    'src/db': ['index.ts', 'table.ts'],
    ...Object.fromEntries(
      cloudFeatures.map((feature) => [
        `src/${feature}`,
        ['index.ts', 'handlers.ts'],
      ]),
    ),
  }),
  areas: [`${CLOUD}/src`],
  imports: pairs(`${CLOUD}/src`, [
    ['index.ts', 'worker.ts'],
    ['db/index.ts', 'db/table.ts'],
    ...cloudFeatures.flatMap((feature): ReadonlyArray<[string, string]> => [
      ['worker.ts', `${feature}/index.ts`],
      [`${feature}/index.ts`, `${feature}/handlers.ts`],
      [`${feature}/handlers.ts`, 'db/index.ts'],
    ]),
  ]),
  check: {
    _tag: 'Checked',
    violations: [],
    warnings: [],
    excepted: [],
    doors: [],
  },
};

const notes: PackageContents = {
  path: '',
  files: [
    'README.md',
    'package.json',
    'src/app.ts',
    'src/editor/index.ts',
    'src/editor/toolbar.ts',
    'src/store/index.ts',
  ],
  areas: ['src'],
  imports: [
    ['src/app.ts', 'src/editor/index.ts'],
    ['src/app.ts', 'src/store/index.ts'],
    ['src/editor/index.ts', 'src/editor/toolbar.ts'],
    ['src/editor/index.ts', 'src/store/index.ts'],
  ],
  check: unchecked,
};

const known: Readonly<Record<string, PackageContents>> = {
  [HUB]: hub,
  [CLOUD]: cloud,
  '.': notes,
};

export const contentsOf = (path: string): PackageContents | undefined =>
  known[path];

export const plainContents = (path: string): PackageContents => ({
  path,
  files: [`${path}/package.json`, `${path}/src/index.ts`],
  areas: [`${path}/src`],
  imports: [],
  check: unchecked,
});
