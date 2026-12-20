import type {
  FolderList,
  Package,
  Where,
  Worktree,
} from '../../../../server/rpc/contract/index.js';

const HOME = '/Users/ada';
export const KESTACK = `${HOME}/code/kestack`;
const CONNECT = `${HOME}/code/trees/connect-v2`;
const LONG = 'client-work-archive-with-a-very-long-folder-name';

const FOLDERS: Readonly<Record<string, ReadonlyArray<string>>> = {
  '/': ['Users', 'tmp'],
  '/Users': ['ada', 'Shared'],
  [HOME]: ['.config', '.ssh', 'code', 'Documents', 'Downloads'],
  [`${HOME}/Documents`]: [LONG],
  [`${HOME}/Documents/${LONG}`]: ['2026'],
  [`${HOME}/Documents/${LONG}/2026`]: ['design'],
  [`${HOME}/Documents/${LONG}/2026/design`]: ['experiments'],
  [`${HOME}/Documents/${LONG}/2026/design/experiments`]: [
    'mobile-prototypes-for-the-new-onboarding-flow',
  ],
  [`${HOME}/code`]: ['kestack', 'notes', 'trees'],
  [`${HOME}/code/trees`]: ['connect-v2'],
  [KESTACK]: [
    '.claude',
    '.github',
    'apps',
    'devtools',
    'foundation',
    'platform',
  ],
  [`${KESTACK}/apps`]: ['docs', 'hybrid'],
  [CONNECT]: ['apps', 'devtools', 'foundation', 'platform'],
  [`${CONNECT}/apps`]: ['docs', 'hybrid'],
};

const WORKTREES: ReadonlyArray<Worktree> = [
  {
    name: 'kestack',
    folder: KESTACK,
    path: '~/code/kestack',
    branch: 'main',
    main: true,
  },
  {
    name: 'connect-v2',
    folder: CONNECT,
    path: '~/code/trees/connect-v2',
    branch: 'feat/connect-v2',
    main: false,
  },
];

const PACKAGES = [
  { name: '@kestack/docs', path: 'apps/docs', fakeApp: true },
  { name: '@kestack/hybrid', path: 'apps/hybrid', fakeApp: true },
  { name: '@kestack/devtools', path: 'devtools/devtools', fakeApp: true },
  { name: '@kestack/kabuki', path: 'foundation/kabuki', fakeApp: false },
  {
    name: '@kestack/cli-platform',
    path: 'platform/cli-platform',
    fakeApp: false,
  },
  {
    name: '@kestack/web-platform',
    path: 'platform/web-platform',
    fakeApp: false,
  },
];

export const shortened = (folder: string) =>
  folder === HOME || folder.startsWith(`${HOME}/`)
    ? `~${folder.slice(HOME.length)}`
    : folder;

export const expanded = (path: string) =>
  path === '~' || path.startsWith('~/') ? `${HOME}${path.slice(1)}` : path;

const inside = (folder: string, top: string) =>
  folder === top || folder.startsWith(`${top}/`);

export const repositoryAt = (folder: string) =>
  folder === KESTACK ? { name: 'kestack', worktrees: WORKTREES.length } : null;

export const foldersAt = (path: string): FolderList | null => {
  const folder = expanded(path).replace(/(.)\/+$/, '$1');
  if (!folder.startsWith('/')) return null;
  const parent = folder === '/' ? null : folder.replace(/\/[^/]*$/, '') || '/';
  return {
    path: shortened(folder),
    parent: parent === null ? null : shortened(parent),
    repository: repositoryAt(folder),
    folders: (FOLDERS[folder] ?? []).map((name) => ({
      name,
      path: shortened(`${folder === '/' ? '' : folder}/${name}`),
      hidden: name.startsWith('.'),
      repository:
        repositoryAt(`${folder === '/' ? '' : folder}/${name}`) !== null,
    })),
  };
};

export const worktreesOf = (folder: string) =>
  folder === KESTACK ? WORKTREES : null;

export const packagesIn = (folder: string): ReadonlyArray<Package> | null =>
  WORKTREES.some((one) => one.folder === folder)
    ? PACKAGES.map((one) => ({ ...one, folder: `${folder}/${one.path}` }))
    : null;

export const whereOf = (folder: string): Where => {
  const worktree = WORKTREES.find((one) => inside(folder, one.folder));
  if (worktree === undefined)
    return {
      found: true,
      repository: null,
      repo: null,
      worktree: null,
      branch: null,
      path: shortened(folder),
    };
  return {
    found: true,
    repository: KESTACK,
    repo: 'kestack',
    worktree: worktree.main ? null : worktree.name,
    branch: worktree.branch,
    path: folder.slice(worktree.folder.length + 1),
  };
};
