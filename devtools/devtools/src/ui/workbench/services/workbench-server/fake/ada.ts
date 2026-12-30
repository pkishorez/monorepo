import type {
  App,
  Browser,
  Folder,
  FolderList,
  Instance,
  Project,
} from '../../../../../server/workbench/rpc/workbench/contract/index.js';
import { placeNameIn } from './instances.js';

const HOME = '/Users/ada';
const CODE = `${HOME}/code`;

const WEB_APPS = ['connect/ui', 'connect/ui-to-update', 'web', 'notes'];

const way = (id: string, name = 'default', missing: Array<string> = []) => ({
  name,
  address: `https://${id.split('/').toReversed().join('.')}.main.monorepo.kishore.computer`,
  isWebApp: WEB_APPS.includes(id),
  hasBuild: true,
  missingSecrets: missing,
});

const app = (
  id: string,
  given: Partial<Omit<App, 'id' | 'name' | 'group'>> = {},
): App => {
  const [name = id, group = null] = id.split('/').toReversed();
  return {
    id,
    name,
    group,
    ways: [way(id)],
    instances: 'one-per-worktree',
    uses: [],
    data: '.alchemy',
    about: null,
    onlyForTests: false,
    ...given,
  };
};

const API_AND_WEB = [
  app('api', { data: 'data' }),
  app('web', { uses: ['api'], data: null }),
];

export const GOOGLE = 'https://auth.kishore.computer';

export const APPS: Readonly<Record<string, ReadonlyArray<App>>> = {
  monorepo: [
    app('auth', {
      ways: [
        way('auth', 'fake'),
        {
          name: 'google',
          address: GOOGLE,
          isWebApp: false,
          hasBuild: false,
          missingSecrets: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'],
        },
      ],
    }),
    app('connect/cloud', { uses: ['auth'] }),
    app('connect/ui', { uses: ['auth', 'connect/cloud'], data: null }),
    app('connect/launcher', {
      ways: [
        {
          name: 'default',
          address: null,
          isWebApp: false,
          hasBuild: false,
          missingSecrets: [],
        },
      ],
      uses: ['auth', 'connect/cloud'],
      instances: 'many-per-worktree',
      data: 'KESTACK_HOME',
    }),
    app('connect/ui-to-update', {
      about: 'A copy of ui, for the test “Add an App”.',
      onlyForTests: true,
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

const LAUNCHER_LOG = [
  '$ pnpm build',
  '✓ built in 1.2s',
  '$ pnpm start',
  'To sign in, open https://auth.feat-workbench.monorepo.kishore.computer/device?code=WDJB-MJHT',
  'and check it shows the code WDJB-MJHT.',
  '',
].join('\n');

const FAILED_LOG = [
  '$ pnpm build',
  '✓ contracts',
  '✓ connect-server',
  'src/worker.ts:27 Property "auth" does not exist',
  'The build failed, with code 1.',
  '',
].join('\n');

const RUNNING_LOG = '$ pnpm build\n✓ built in 1.2s\n$ pnpm start\nReady\n';

export const logFor = ({ app: id, status }: Pick<Instance, 'app' | 'status'>) =>
  status === 'Failed'
    ? FAILED_LOG
    : id === 'connect/launcher'
      ? LAUNCHER_LOG
      : status === 'Starting'
        ? '$ pnpm build\n'
        : RUNNING_LOG;

export const instance = (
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
    way: 'default',
    status,
    problem: null,
    address: null,
    placeName: placeNameIn({ project: projectId, worktree, name }),
    uses: [],
    startedAt: 1,
    isForTests: false,
    usedBy: [],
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
  instance('monorepo fix-login', 'auth-google', 'Running', {
    app: 'auth',
    way: 'google',
    address: GOOGLE,
  }),
  instance('monorepo fix-login', 'connect-cloud', 'Failed', {
    ...CLOUD,
    problem: 'The build failed, with code 1.',
  }),
  instance('notes main', 'notes', 'Running'),
];

export const PICTURE = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800" font-family="system-ui"><rect width="1280" height="800" fill="#fff"/><rect width="280" height="800" fill="#f4f4f5"/><g fill="#d4d4d8"><rect x="32" y="40" width="120" height="16" rx="8"/><rect x="32" y="96" width="200" height="12" rx="6"/><rect x="32" y="128" width="168" height="12" rx="6"/><rect x="32" y="160" width="184" height="12" rx="6"/></g><text x="780" y="380" text-anchor="middle" font-size="32" font-weight="600" fill="#18181b">Good morning, Ada</text><rect x="680" y="420" width="200" height="48" rx="24" fill="#18181b"/><text x="780" y="451" text-anchor="middle" font-size="18" fill="#fff">New chat</text></svg>`,
)}`;

export const PHONE_PICTURE = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 393 659" font-family="system-ui"><rect width="393" height="659" fill="#fff"/><rect x="24" y="24" width="96" height="14" rx="7" fill="#d4d4d8"/><text x="196" y="310" text-anchor="middle" font-size="24" font-weight="600" fill="#18181b">Good morning, Ada</text><rect x="116" y="340" width="160" height="44" rx="22" fill="#18181b"/><text x="196" y="368" text-anchor="middle" font-size="16" fill="#fff">New chat</text></svg>`,
)}`;

export const browserIn = (
  { project: projectId, worktree, name, address }: Instance,
  { number, kind }: Pick<Browser, 'number' | 'kind'>,
  status: Browser['status'],
): Browser => {
  const id = `browser-${number}.${placeNameIn({ project: projectId, worktree, name })}`;
  return {
    id,
    project: projectId,
    worktree,
    instance: name,
    number,
    kind,
    scenario: null,
    status,
    problem: null,
    url: `${address ?? `https://${name}.${worktree}.${projectId}.kishore.computer`}/chats`,
    picture: kind === 'Safari' ? PHONE_PICTURE : PICTURE,
    inspector: kind === 'Chrome' ? `/browsers/${id}/inspector` : null,
  };
};

export const BROWSERS: ReadonlyArray<Browser> = INSTANCES.filter(
  ({ name }) => name === 'connect-ui',
).map((one) => browserIn(one, { number: 1, kind: 'Chrome' }, 'Open'));
