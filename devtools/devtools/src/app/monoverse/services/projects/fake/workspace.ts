import type {
  Check,
  DependencyKind,
  Workspace,
} from '../../../server/rpc/project/contract/index.js';
import type { Link } from '../contract/index.js';
import { contentsOf } from './contents.js';

export const REPO = '/Users/ada/code/kestack';
export const NOTES = '/Users/ada/code/pocket-notes';
export const SITE = '/Users/ada/code/old-site';

type Dependencies = ReadonlyArray<
  readonly [string, ReadonlyArray<DependencyKind>]
>;

const runtime = ['runtime'] as const;
const dev = ['dev'] as const;
const linted = ['@kestack/monoverse', dev] as const;

const unchecked: Check = { _tag: 'Unchecked' };

const tool = (
  path: string,
  name: string,
  version: string,
  dependencies: Dependencies,
): Workspace['packages'][number] => ({
  name,
  path,
  version,
  private: true,
  dependencies: dependencies.map(([dependency, kinds]) => ({
    name: dependency,
    kinds: [...kinds],
  })),
  check: contentsOf(path)?.check ?? unchecked,
});

const packages = [
  tool('foundation/kabuki', '@kestack/kabuki', '0.4.2', [linted]),
  tool('foundation/use-gesture', '@kestack/use-gesture', '0.1.8', [linted]),
  tool('platform/web-platform', '@kestack/web-platform', '0.3.1', [
    ['@kestack/kabuki', runtime],
    ['@kestack/use-gesture', runtime],
    linted,
  ]),
  tool('devtools/monoverse', '@kestack/monoverse', '0.2.0', []),
  tool(
    'apps/connect/contracts/plugin',
    '@kestack/connect-plugin-contract',
    '0.1.4',
    [linted],
  ),
  tool(
    'apps/connect/contracts/cloud',
    '@kestack/connect-cloud-contract',
    '0.1.4',
    [['@kestack/connect-plugin-contract', runtime], linted],
  ),
  tool(
    'apps/connect/contracts/host',
    '@kestack/connect-host-contract',
    '0.1.4',
    [['@kestack/connect-plugin-contract', runtime], linted],
  ),
  tool('apps/connect/kit/server', '@kestack/connect-kit-server', '0.1.4', [
    ['@kestack/connect-plugin-contract', runtime],
    ['@kestack/connect-cloud-contract', runtime],
    linted,
  ]),
  tool('apps/connect/kit/ui', '@kestack/connect-kit-ui', '0.1.4', [
    ['@kestack/connect-host-contract', runtime],
    ['@kestack/web-platform', runtime],
    linted,
  ]),
  tool('apps/connect/cloud', '@kestack/connect-cloud', '0.1.4', [
    ['@kestack/connect-cloud-contract', runtime],
    ['@kestack/kabuki', runtime],
    linted,
  ]),
  tool('apps/connect/hub', '@kestack/connect-hub', '0.1.4', [
    ['@kestack/connect-cloud-contract', runtime],
    ['@kestack/connect-host-contract', runtime],
    ['@kestack/kabuki', runtime],
    ['@kestack/web-platform', runtime],
    linted,
  ]),
  tool('apps/connect/plugins/todos', '@kestack/connect-todos', '0.1.4', [
    ['@kestack/connect-kit-server', runtime],
    ['@kestack/connect-kit-ui', runtime],
    linted,
  ]),
  tool('apps/connect/plugins/library', '@kestack/connect-library', '0.1.4', [
    ['@kestack/connect-kit-server', runtime],
    ['@kestack/connect-kit-ui', runtime],
    linted,
  ]),
];

const monorepo: Workspace = {
  kind: 'monorepo',
  name: 'kestack',
  path: REPO,
  packageManager: 'pnpm',
  packages,
  cycles: [],
  files: [
    'README.md',
    'package.json',
    'pnpm-workspace.yaml',
    'docs/releases.md',
    ...packages.flatMap(
      ({ path }) =>
        contentsOf(path)?.files ?? [
          `${path}/package.json`,
          `${path}/src/index.ts`,
        ],
    ),
  ],
};

const single: Workspace = {
  kind: 'single-package',
  name: 'pocket-notes',
  path: NOTES,
  packageManager: 'npm',
  packages: [
    {
      name: 'pocket-notes',
      path: '.',
      version: '2.1.0',
      private: true,
      dependencies: [],
      check: unchecked,
    },
  ],
  cycles: [],
  files: contentsOf('.')?.files ?? [],
};

export const workspaceAt = (root: string): Workspace =>
  root === NOTES ? single : monorepo;

export const linksOf = (shown: Workspace): ReadonlyArray<Link> => {
  const pathOf = new Map(shown.packages.map(({ name, path }) => [name, path]));
  return shown.packages.flatMap((pkg) =>
    pkg.dependencies.flatMap(({ name }) => {
      const to = pathOf.get(name);
      return to === undefined ? [] : [[pkg.path, to] as const];
    }),
  );
};
