import type {
  App,
  Folder,
  FolderList,
  Instance,
  Project,
} from '../../../../../server/workbench/rpc/workbench/contract/index.js';

const HOME = '/Users/ada';
const CODE = `${HOME}/code`;

const app = (
  id: string,
  given: Partial<Omit<App, 'id' | 'name' | 'group'>> = {},
): App => {
  const [name = id, group = null] = id.split('/').toReversed();
  return {
    id,
    name,
    group,
    ways: [],
    instances: 'one-per-worktree',
    serves: true,
    uses: [],
    data: '.alchemy',
    ...given,
  };
};

const API_AND_WEB = [
  app('api', { data: 'data' }),
  app('web', { uses: ['api'], data: null }),
];

export const APPS: Readonly<Record<string, ReadonlyArray<App>>> = {
  monorepo: [
    app('auth', { ways: ['fake', 'google'] }),
    app('connect/cloud', { uses: ['auth'] }),
    app('connect/ui', { uses: ['auth', 'connect/cloud'], data: null }),
    app('connect/launcher', {
      uses: ['auth', 'connect/cloud'],
      instances: 'many-per-worktree',
      serves: false,
      data: 'KESTACK_HOME',
    }),
  ],
  notes: [app('notes', { data: 'data' })],
  shop: API_AND_WEB,
  blog: API_AND_WEB,
};

const project = (
  id: string,
  withWorkbench: ReadonlyArray<string>,
  without: ReadonlyArray<string> = [],
): Project => ({
  id,
  path: `${CODE}/${id}`,
  problem: null,
  worktrees: [...withWorkbench, ...without].map((name) => ({
    id: name.replaceAll('/', '-'),
    name,
    path:
      name === 'main'
        ? `${CODE}/${id}`
        : `${CODE}/${id}-${name.replaceAll('/', '-')}`,
    hasWorkbench: withWorkbench.includes(name),
  })),
});

const BLOG = project('blog', ['main']);

export const PROJECTS: ReadonlyArray<Project> = [
  project('monorepo', ['feat/workbench', 'fix/login', 'main'], ['docs/readme']),
  project('notes', ['main', 'feat/search']),
  project('shop', ['main', 'feat/cart']),
];

export const ALL_PROJECTS = [BLOG, ...PROJECTS];

const folder = (
  path: string,
  kind: Folder['kind'] = { _tag: 'Plain' },
): Folder => ({ name: path.split('/').at(-1) ?? path, path, kind });

const inFolder: Readonly<Record<string, ReadonlyArray<Folder>>> = {
  '/': [folder('/Users')],
  '/Users': [folder(HOME)],
  [HOME]: [folder(CODE), folder(`${HOME}/Documents`), folder(`${HOME}/Music`)],
  [`${HOME}/Documents`]: [],
  [`${HOME}/Music`]: [],
  [CODE]: [
    ...ALL_PROJECTS.map(({ path, worktrees }) =>
      folder(path, {
        _tag: 'WithWorkbench',
        worktrees: worktrees
          .filter(({ hasWorkbench }) => hasWorkbench)
          .map(({ name }) => name),
      }),
    ),
    folder(`${CODE}/experiments`),
    folder(`${CODE}/monorepo-fix-login`, {
      _tag: 'WorktreeFolder',
    }),
    folder(`${CODE}/recipes`, { _tag: 'Repository' }),
  ],
  [`${CODE}/experiments`]: [],
};

export const folderList = (asked: string | null): FolderList | null => {
  const path = asked ?? HOME;
  const folders = inFolder[path];
  return folders === undefined
    ? null
    : {
        path,
        home: HOME,
        parent:
          path === '/' ? null : path.slice(0, path.lastIndexOf('/')) || '/',
        folders,
      };
};

const instance = (
  place: string,
  name: string,
  status: Instance['status'],
  given: Partial<Instance> = {},
): Instance => {
  const [projectId = '', worktree = ''] = place.split(' ');
  return {
    id: `${projectId}/${worktree}/${name}`,
    project: projectId,
    worktree,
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
const CLOUD = { app: 'connect/cloud' };
const LAUNCHER = { app: 'connect/launcher' };

export const INSTANCES: ReadonlyArray<Instance> = [
  instance('monorepo feat-workbench', 'auth-fake', 'Running', FAKE_AUTH),
  instance('monorepo feat-workbench', 'connect-cloud', 'Running', CLOUD),
  instance('monorepo feat-workbench', 'connect-ui', 'Running', {
    app: 'connect/ui',
  }),
  instance(
    'monorepo feat-workbench',
    'connect-launcher-1',
    'Running',
    LAUNCHER,
  ),
  instance(
    'monorepo feat-workbench',
    'connect-launcher-2',
    'Stopped',
    LAUNCHER,
  ),
  instance('monorepo fix-login', 'auth-fake', 'Running', FAKE_AUTH),
  instance('monorepo fix-login', 'connect-cloud', 'Failed', {
    ...CLOUD,
    output:
      '$ pnpm build\n✓ contracts\n✓ connect-server\nsrc/worker.ts:27 Property "auth" does not exist\nBuild failed, exit code 1',
  }),
  instance('notes main', 'notes', 'Running'),
];
