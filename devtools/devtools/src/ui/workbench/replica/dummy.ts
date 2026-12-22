import type {
  WorkbenchApp,
  WorkbenchInstance,
  WorkbenchProject,
} from './rows.js';

const app = (
  name: string,
  given: Partial<Omit<WorkbenchApp, 'name'>> = {},
): WorkbenchApp => ({
  name,
  group: null,
  ways: [],
  instances: 'one-per-worktree',
  serves: true,
  uses: [],
  data: '.alchemy',
  ...given,
});

const worktree = (branch: string) => ({
  id: branch.replaceAll('/', '-'),
  branch,
});

export const PROJECTS: ReadonlyArray<WorkbenchProject> = [
  {
    id: 'monorepo',
    worktrees: ['feat/workbench', 'fix/login', 'docs/readme', 'main'].map(
      worktree,
    ),
    apps: [
      app('auth', { ways: ['fake', 'google'] }),
      app('cloud', { group: 'connect', uses: ['auth'] }),
      app('ui', { group: 'connect', uses: ['auth', 'cloud'], data: null }),
      app('launcher', {
        group: 'connect',
        uses: ['auth', 'cloud'],
        instances: 'many-per-worktree',
        serves: false,
        data: 'KESTACK_HOME',
      }),
    ],
  },
  {
    id: 'notes',
    worktrees: ['main', 'feat/search'].map(worktree),
    apps: [app('notes', { data: 'data' })],
  },
  {
    id: 'shop',
    worktrees: ['main', 'feat/cart'].map(worktree),
    apps: [
      app('api', { data: 'data' }),
      app('web', { uses: ['api'], data: null }),
    ],
  },
];

export const addedProject = (id: string): WorkbenchProject =>
  PROJECTS.find((project) => project.id === id) ?? {
    id,
    worktrees: [worktree('main')],
    apps: [
      app('api', { data: 'data' }),
      app('web', { uses: ['api'], data: null }),
    ],
  };

const instance = (
  place: string,
  name: string,
  status: WorkbenchInstance['status'],
  given: Partial<WorkbenchInstance> = {},
): WorkbenchInstance => {
  const [project = '', worktreeId = ''] = place.split(' ');
  return {
    id: `${project}/${worktreeId}/${name}`,
    project,
    worktree: worktreeId,
    name,
    app: name,
    way: null,
    status,
    output:
      status === 'Running'
        ? '$ pnpm build\n✓ built in 1.2s\n$ pnpm start\nReady'
        : '',
    ...given,
  };
};

const FAKE_AUTH = { app: 'auth', way: 'fake' };

export const INSTANCES: ReadonlyArray<WorkbenchInstance> = [
  instance('monorepo feat-workbench', 'auth-fake', 'Running', FAKE_AUTH),
  instance('monorepo feat-workbench', 'cloud', 'Running'),
  instance('monorepo feat-workbench', 'ui', 'Running'),
  instance('monorepo feat-workbench', 'launcher-1', 'Running', {
    app: 'launcher',
  }),
  instance('monorepo feat-workbench', 'launcher-2', 'Stopped', {
    app: 'launcher',
  }),
  instance('monorepo fix-login', 'auth-fake', 'Running', FAKE_AUTH),
  instance('monorepo fix-login', 'cloud', 'Failed', {
    output:
      '$ pnpm build\n✓ contracts\n✓ connect-server\nsrc/worker.ts:27 Property "auth" does not exist\nBuild failed, exit code 1',
  }),
  instance('notes main', 'notes', 'Running'),
];
