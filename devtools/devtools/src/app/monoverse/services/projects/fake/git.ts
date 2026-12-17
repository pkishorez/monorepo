import {
  uncommittedBase,
  type Branches,
  type ChangedPath,
  type FileDiff,
} from '../../../server/rpc/git/contract/index.js';
import { REPO } from './workspace.js';

export const branches: Branches = {
  current: 'main',
  defaultBase: 'main',
  branches: [
    { name: 'main', remote: false, worktree: REPO },
    {
      name: 'feat/agents',
      remote: false,
      worktree: `${REPO}/.worktrees/agents`,
    },
    {
      name: 'fix/sign-in-again',
      remote: false,
      worktree: `${REPO}/.worktrees/sign-in`,
    },
    { name: 'chore/upgrade-effect', remote: false, worktree: null },
    { name: 'feat/library-covers', remote: false, worktree: null },
    { name: 'spike/offline-first', remote: false, worktree: null },
    { name: 'origin/main', remote: true, worktree: null },
    { name: 'origin/feat/shared-lists', remote: true, worktree: null },
  ],
};

const hub = 'apps/connect/hub';
const device = `${hub}/src/actor-device`;

const uncommitted: ReadonlyArray<ChangedPath> = [
  { path: `${device}/logic/updates.ts`, status: 'modified' },
  { path: `${device}/logic/workers.ts`, status: 'modified' },
  {
    path: `${device}/children/actor-account/view/view.tsx`,
    status: 'modified',
  },
  { path: `${hub}/src/services/network/real/probe.ts`, status: 'added' },
  { path: `${hub}/src/services/network/real/ping.ts`, status: 'deleted' },
  { path: 'apps/connect/cloud/src/pages/handlers.ts', status: 'modified' },
  { path: 'docs/releases.md', status: 'modified' },
];

const committed: ReadonlyArray<ChangedPath> = [
  ...uncommitted,
  { path: 'apps/connect/cloud/src/agents/index.ts', status: 'added' },
  { path: 'apps/connect/cloud/src/agents/handlers.ts', status: 'added' },
  { path: 'package.json', status: 'modified' },
];

export const changedSince = (base: string) =>
  base === uncommittedBase ? uncommitted : committed;

const before = [
  "import { Effect } from 'effect';",
  "import type { DeviceShape } from './shared/index.ts';",
  '',
  'export const updates = {',
  "  SignedOut: () => ({ state: { _tag: 'SignedOut' } }),",
];

const lost = ['  Lost: () => ({}),'];

const found = [
  "  Lost: ({ at }) => ({ state: { _tag: 'Offline', since: at } }),",
  '  Found: (_, { state }) =>',
  "    state._tag === 'Offline' ? { command: refresh() } : {},",
];

const after = ['};'];

const textOf = (path: string) => `export const name = '${path}';`;

export const contentOf = (path: string): string => {
  if (path.endsWith('.json'))
    return `{\n  "name": "kestack",\n  "private": true\n}\n`;
  if (path.endsWith('.md'))
    return '# kestack\n\nPackages for building full-stack Effect apps, and the apps built on them.\n';
  return [...before, ...found, ...after, '', textOf(path), ''].join('\n');
};

const lines = (
  kind: 'added' | 'removed',
  contents: ReadonlyArray<string>,
): FileDiff['hunks'][number]['lines'] =>
  contents.map((content, index) => ({
    kind,
    content,
    ...(kind === 'added' ? { newNumber: index + 1 } : { oldNumber: index + 1 }),
  }));

export const diffOf = (
  path: string,
  status: ChangedPath['status'],
): FileDiff => {
  const whole = contentOf(path).trimEnd().split('\n');
  if (status === 'added')
    return {
      path,
      hunks: [
        {
          header: `@@ -0,0 +1,${whole.length} @@`,
          oldStart: 0,
          newStart: 1,
          lines: lines('added', whole),
        },
      ],
    };
  if (status === 'deleted')
    return {
      path,
      hunks: [
        {
          header: `@@ -1,${whole.length} +0,0 @@`,
          oldStart: 1,
          newStart: 0,
          lines: lines('removed', whole),
        },
      ],
    };
  const start = before.length + 1;
  return {
    path,
    hunks: [
      {
        header: `@@ -1,${before.length + lost.length + 1} +1,${before.length + found.length + 1} @@`,
        oldStart: 1,
        newStart: 1,
        lines: [
          ...before.map((content, index) => ({
            kind: 'context' as const,
            content,
            oldNumber: index + 1,
            newNumber: index + 1,
          })),
          ...lost.map((content, index) => ({
            kind: 'removed' as const,
            content,
            oldNumber: start + index,
          })),
          ...found.map((content, index) => ({
            kind: 'added' as const,
            content,
            newNumber: start + index,
          })),
          ...after.map((content, index) => ({
            kind: 'context' as const,
            content,
            oldNumber: start + lost.length + index,
            newNumber: start + found.length + index,
          })),
        ],
      },
    ],
  };
};
