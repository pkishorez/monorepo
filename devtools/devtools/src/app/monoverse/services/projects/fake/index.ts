import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';

import { ProjectEntrySchema } from '../../../server/rpc/projects/contract/index.js';
import {
  WorkspaceSchema,
  type DependencyKind,
  type Workspace,
} from '../../../server/rpc/project/contract/index.js';
import { Projects, ProjectsProblem, type Link } from '../contract/index.js';

const OnDisk = Schema.Struct({
  projects: Schema.Array(ProjectEntrySchema),
  workspace: WorkspaceSchema,
});
type OnDisk = typeof OnDisk.Type;

const root = '/repo';

const tool = (
  path: string,
  name: string,
  dependencies: ReadonlyArray<readonly [string, ReadonlyArray<DependencyKind>]>,
): Workspace['packages'][number] => ({
  name,
  path,
  private: true,
  dependencies: dependencies.map(([dependency, kinds]) => ({
    name: dependency,
    kinds: [...kinds],
  })),
  check: { _tag: 'Unchecked' },
});

const runtime = ['runtime'] as const;
const dev = ['dev'] as const;
const linted = ['@kestack/monoverse', dev] as const;

const packages = [
  tool('foundation/kabuki', '@kestack/kabuki', [linted]),
  tool('platform/web-platform', '@kestack/web-platform', [
    ['@kestack/kabuki', runtime],
    linted,
  ]),
  tool('devtools/monoverse', '@kestack/monoverse', []),
  tool('apps/connect/contracts/plugin', '@kestack/connect-plugin-contract', [
    linted,
  ]),
  tool('apps/connect/contracts/cloud', '@kestack/connect-cloud-contract', [
    ['@kestack/connect-plugin-contract', runtime],
    linted,
  ]),
  tool('apps/connect/contracts/host', '@kestack/connect-host-contract', [
    ['@kestack/connect-plugin-contract', runtime],
    linted,
  ]),
  tool('apps/connect/kit/server', '@kestack/connect-kit-server', [
    ['@kestack/connect-plugin-contract', runtime],
    ['@kestack/connect-cloud-contract', runtime],
    linted,
  ]),
  tool('apps/connect/kit/ui', '@kestack/connect-kit-ui', [
    ['@kestack/connect-host-contract', runtime],
    ['@kestack/web-platform', runtime],
    linted,
  ]),
  tool('apps/connect/cloud', '@kestack/connect-cloud', [
    ['@kestack/connect-cloud-contract', runtime],
    ['@kestack/kabuki', runtime],
    linted,
  ]),
  tool('apps/connect/hub', '@kestack/connect-hub', [
    ['@kestack/connect-cloud-contract', runtime],
    ['@kestack/connect-host-contract', runtime],
    linted,
  ]),
  tool('apps/connect/dev', '@kestack/connect-dev', [
    ['@kestack/connect-kit-server', runtime],
    linted,
  ]),
  tool('apps/connect/plugins/todos', '@kestack/connect-todos', [
    ['@kestack/connect-kit-server', runtime],
    ['@kestack/connect-kit-ui', runtime],
    ['@kestack/connect-dev', dev],
    linted,
  ]),
];

const workspace: Workspace = {
  kind: 'monorepo',
  name: 'kestack',
  path: root,
  packageManager: 'pnpm',
  packages,
  cycles: [],
  files: [
    'package.json',
    'pnpm-workspace.yaml',
    ...packages.flatMap(({ path }) => [
      `${path}/package.json`,
      `${path}/src/index.ts`,
    ]),
  ],
};

const linksOf = (shown: Workspace): ReadonlyArray<Link> => {
  const pathOf = new Map(shown.packages.map(({ name, path }) => [name, path]));
  return shown.packages.flatMap((pkg) =>
    pkg.dependencies.flatMap(({ name }) => {
      const to = pathOf.get(name);
      return to === undefined ? [] : [[pkg.path, to] as const];
    }),
  );
};

const refused = (message: string) =>
  Effect.fail(new ProjectsProblem({ message, reason: 'failed' }));

export const projectsFake = Fake.make({
  name: 'projects',
  state: OnDisk,
  initial: {
    projects: [{ id: 'kestack', path: root, name: 'kestack', addedAt: 0 }],
    workspace,
  } satisfies OnDisk,
  controls: {},
  layer: (state) =>
    Layer.succeed(Projects)({
      projects: () =>
        Effect.map(SubscriptionRef.get(state), ({ projects }) => projects),
      addProject: () => refused('Adding a project is not part of the fake.'),
      removeProject: () =>
        refused('Removing a project is not part of the fake.'),
      listFolders: () => refused('There are no folders in the fake.'),
      analyse: () =>
        Effect.map(SubscriptionRef.get(state), (now) => ({
          workspace: now.workspace,
          links: linksOf(now.workspace),
          cycles: [],
        })),
      readPackage: ({ path }) =>
        Effect.succeed({
          path,
          files: [`${path}/package.json`, `${path}/src/index.ts`],
          areas: [],
          imports: [],
          check: { _tag: 'Unchecked' as const },
        }),
      branches: () =>
        Effect.succeed({
          current: 'main',
          defaultBase: 'main',
          branches: [{ name: 'main', worktree: root }],
        }),
      changes: () => Effect.succeed({ baseRef: 'main', files: [] }),
      readFile: ({ path }) => refused(`${path} is not in the fake.`),
      fileDiff: ({ path }) => refused(`${path} is not in the fake.`),
    }),
});
