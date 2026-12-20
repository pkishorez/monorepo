import type {
  Branch,
  ChangedFile,
  ChangedFiles,
  Commit,
  FileContents,
  MyReview,
  PullRequest,
  PullRequestFilter,
  ReviewMarks,
  Source,
  UncommittedWorktree,
} from '../../../../server/rpc/contract/index.js';
import {
  isWanted,
  sourceKeyOf,
} from '../../../../server/rpc/contract/index.js';
import { KESTACK } from './disk.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const TREES = '/Users/ada/code/trees';

export const ACCOUNT = 'ada-lovelace';

const pullRequest = (
  number: number,
  title: string,
  head: string,
  age: number,
  added: number,
  removed: number,
  how: Partial<PullRequest>,
): PullRequest => ({
  number,
  title,
  author: 'grace',
  avatar: null,
  head,
  base: 'main',
  headOid: `${number}`.padEnd(40, 'a'),
  createdAt: Date.now() - age,
  updatedAt: Date.now() - age / 4,
  draft: false,
  files: FILES.length,
  added,
  removed,
  url: `https://github.com/kestack/kestack/pull/${number}`,
  requested: false,
  assigned: false,
  mine: false,
  asked: null,
  decision: null,
  checks: 'passing',
  progress: null,
  myReview: null,
  ...how,
});

export const pullRequestsOf = (): ReadonlyArray<PullRequest> => [
  pullRequest(
    214,
    'Connect v2: DevTools picker, projects and worktrees',
    'feat/connect-v2',
    2 * DAY,
    4210,
    3880,
    {
      requested: true,
      asked: { by: 'linus', at: Date.now() - 2 * HOUR },
      checks: 'pending',
    },
  ),
  pullRequest(
    213,
    'Haptics play natively on the device',
    'feat/haptics-native',
    5 * HOUR,
    612,
    140,
    { assigned: true, decision: 'changes-requested', checks: 'failing' },
  ),
  pullRequest(212, 'Cloud gets its first tests', 'test/cloud', DAY, 388, 12, {
    mine: true,
    author: ACCOUNT,
    draft: true,
    checks: null,
  }),
  pullRequest(
    211,
    'Docs read the README of each package',
    'docs/readmes',
    3 * DAY,
    96,
    40,
    { decision: 'approved' },
  ),
];

export type MyReviews = ReadonlyArray<MyReview & { readonly number: number }>;

const myReviewIn = (reviews: MyReviews, number: number): MyReview | null => {
  const found = reviews.findLast((one) => one.number === number);
  return found === undefined ? null : { verdict: found.verdict, at: found.at };
};

export const wantedOf = (filter: PullRequestFilter, reviews: MyReviews) =>
  pullRequestsOf()
    .filter((one) => isWanted(filter, one))
    .map((one) => ({ ...one, myReview: myReviewIn(reviews, one.number) }));

const worktree = (
  name: string,
  folder: string,
  branch: string,
  tally: Pick<UncommittedWorktree, 'files' | 'folders' | 'added' | 'removed'>,
  main = false,
): UncommittedWorktree => ({
  name,
  folder,
  path: folder.replace('/Users/ada', '~'),
  branch,
  main,
  ...tally,
});

const CLEAN = { files: 0, folders: 0, added: 0, removed: 0 };

export const uncommittedOf = (clean: boolean) => [
  ...(clean
    ? []
    : [
        worktree('connect-v2', `${TREES}/connect-v2`, 'feat/connect-v2', {
          files: 14,
          folders: 3,
          added: 220,
          removed: 41,
        }),
        worktree(
          'kestack',
          KESTACK,
          'main',
          { files: 2, folders: 1, added: 8, removed: 2 },
          true,
        ),
      ]),
  ...(clean
    ? [
        worktree('connect-v2', `${TREES}/connect-v2`, 'feat/connect-v2', CLEAN),
        worktree('kestack', KESTACK, 'main', CLEAN, true),
      ]
    : []),
  worktree(
    'cloud-tests',
    `${TREES}/cloud-tests`,
    'feat/connect-cloud-tests',
    CLEAN,
  ),
  worktree('tabs-fix', `${TREES}/tabs-fix`, 'fix/tabs', CLEAN),
];

const branch = (
  name: string,
  parent: string | null,
  ahead: number,
  behind: number,
  age: number,
  how: Partial<Branch> = {},
): Branch => ({
  name,
  remote: false,
  upstream: null,
  parent,
  against: parent,
  ahead,
  behind,
  worktree: null,
  main: false,
  merged: false,
  committedAt: Date.now() - age,
  ...how,
});

export const branchesOf = (remote: boolean) => ({
  base: 'main',
  branches: [
    branch('main', null, 0, 0, 3 * HOUR, {
      upstream: 'origin/main',
      against: 'origin/main',
      main: true,
      worktree: { name: 'kestack', main: true },
    }),
    branch('feat/connect-v2', 'main', 32, 4, HOUR, {
      upstream: 'origin/feat/connect-v2',
      worktree: { name: 'connect-v2', main: false },
    }),
    branch('feat/connect-cloud-tests', 'feat/connect-v2', 3, 0, DAY, {
      worktree: { name: 'cloud-tests', main: false },
    }),
    branch('feat/haptics-native', 'main', 6, 0, 5 * HOUR),
    branch('fix/tabs', 'main', 1, 40, 21 * DAY, {
      worktree: { name: 'tabs-fix', main: false },
    }),
    branch('chore/old-readme', 'main', 0, 12, 60 * DAY, { merged: true }),
    ...(remote
      ? [
          branch('origin/main', null, 0, 0, 3 * HOUR, { remote: true }),
          branch('origin/feat/connect-v2', 'origin/main', 30, 4, 2 * HOUR, {
            remote: true,
          }),
        ]
      : []),
  ],
});

const commit = (sha: string, subject: string, age: number): Commit => ({
  sha: sha.padEnd(40, '0'),
  subject,
  author: 'Ada',
  committedAt: Date.now() - age,
});

export const commitsOf = (name: string) => ({
  commits: [
    commit(
      '6e29fd7',
      `the pickers hide dot folders until asked (${name})`,
      HOUR,
    ),
    commit('cfbbb28', 'projects, worktrees, packages read as cards', 3 * HOUR),
    commit('4827207', 'Projects on Home, and a Fake App is added', 5 * HOUR),
  ],
});

const CHILDREN = 'devtools/devtools/src/ui/actor-app/children';

const file = (
  path: string,
  status: ChangedFile['status'],
  added: number,
  removed: number,
): ChangedFile => ({ path, status, added, removed, hash: `h1:${path}` });

const FILES: ReadonlyArray<ChangedFile> = [
  file('.changeset/devtools-projects.md', 'added', 12, 0),
  file('.changeset/web-platform-menu-align.md', 'added', 19, 0),
  file(`${CHILDREN}/actor-fake-apps/actor.tsx`, 'modified', 82, 61),
  file(`${CHILDREN}/actor-fake-apps/shape.ts`, 'modified', 24, 9),
  file(`${CHILDREN}/actor-fake-apps/view/app-row.tsx`, 'modified', 70, 60),
  file(`${CHILDREN}/actor-fake-apps/view/view.tsx`, 'modified', 120, 110),
  file(`${CHILDREN}/actor-projects/actor.tsx`, 'added', 200, 0),
  file(`${CHILDREN}/actor-projects/shape.ts`, 'added', 120, 0),
  file(`${CHILDREN}/actor-projects/view/view.tsx`, 'added', 300, 0),
  file('devtools/devtools/monoverse.json', 'modified', 4, 0),
  file(
    'platform/web-platform/src/ui/components/context-menu/context-menu.tsx',
    'modified',
    18,
    2,
  ),
  file(
    'platform/web-platform/src/ui/components/menu/old-menu.tsx',
    'deleted',
    0,
    44,
  ),
];

const FOUNDATION = [
  'cli-platform',
  'effect-ui',
  'replica',
  'kabuki',
  'schema-tools',
  'test-kit',
].flatMap((name) => [
  `foundation/${name}/package.json`,
  `foundation/${name}/README.md`,
  ...Array.from(
    { length: 40 },
    (_, at) => `foundation/${name}/src/part-${String(at).padStart(2, '0')}.ts`,
  ),
]);

const CONTEXT: ReadonlyArray<string> = [
  `${CHILDREN}/actor-fake-apps/index.ts`,
  `${CHILDREN}/actor-fake-apps/scenes/index.ts`,
  `${CHILDREN}/actor-tab/actor.tsx`,
  `${CHILDREN}/actor-tab/shape.ts`,
  'devtools/devtools/package.json',
  ...FOUNDATION,
  'package.json',
  'pnpm-workspace.yaml',
  'README.md',
];

const titleOf = (source: Source, reviews: MyReviews) => {
  if (source._tag === 'PullRequest') {
    const found = pullRequestsOf().find(
      ({ number }) => number === source.number,
    );
    return {
      title: `#${source.number} ${found?.title ?? 'A pull request'}`,
      range: `main…${found?.head ?? 'feat/branch'}`,
      url: found?.url ?? null,
      summary: '9 commits · 12 files',
      reviewer: {
        account: ACCOUNT,
        mine: found?.mine ?? false,
        myReview: myReviewIn(reviews, source.number),
      },
    };
  }
  if (source._tag === 'Uncommitted')
    return {
      title: source.worktree.split('/').at(-1) ?? source.worktree,
      range: 'uncommitted',
      url: null,
      summary: '12 files · 6 folders',
      reviewer: null,
    };
  return {
    title: source.head,
    range: `${source.base}…${source.head}`,
    url: null,
    summary: '9 commits · 12 files',
    reviewer: null,
  };
};

const GENERATED = Array.from({ length: 300 }, (_, at) =>
  file(
    `devtools/devtools/src/generated/part-${String(at).padStart(3, '0')}.ts`,
    'added',
    7,
    0,
  ),
);

const filesOf = (big: boolean) => (big ? [...FILES, ...GENERATED] : FILES);

export const changedFilesOf = (
  source: Source,
  changed: ReadonlyArray<string>,
  big = false,
  reviews: MyReviews = [],
): ChangedFiles =>
  source._tag === 'Compare' && source.base === source.head
    ? { ...titleOf(source, reviews), files: [], context: [], commits: null }
    : {
        ...titleOf(source, reviews),
        files: filesOf(big).map((one) =>
          changed.includes(one.path) ? { ...one, hash: `h2:${one.path}` } : one,
        ),
        context: CONTEXT,
        commits:
          source._tag === 'Uncommitted'
            ? null
            : { base: 'b'.repeat(40), head: 'h'.repeat(40) },
      };

export const patchesUnder = (path: string, big: boolean) =>
  filesOf(big)
    .filter((one) => one.path === path || one.path.startsWith(`${path}/`))
    .map((one) => ({ path: one.path, patch: patchOf(one.path) }));

export const patchOf = (path: string) => `diff --git a/${path} b/${path}
--- a/${path}
+++ b/${path}
@@ -20,6 +20,7 @@ data
   model: Schema.Struct({
-    recent: Schema.Array(Recent),
+    kept: Schema.Array(Kept),
+    projects: Schema.Array(Project),
     building: Schema.Array(Building),
   }),
@@ -48,4 +64,5 @@ messages
-    StopAsked: Schema.Struct(Folder),
+    RemoveAsked: Schema.Struct(Folder),
+    ProjectAdded: Schema.Struct(Project),
     RetryAsked: Schema.Struct({}),
`;

export const marked = (
  marks: ReviewMarks,
  project: string,
  source: string,
  given: ReadonlyArray<{
    readonly path: string;
    readonly hash: string;
    readonly reviewed: boolean;
  }>,
  at: number,
): ReviewMarks => {
  const written = given.map(({ path, hash, reviewed }, index) => ({
    value: {
      markId: JSON.stringify([project, source, path]),
      project,
      source,
      path,
      hash,
      reviewed,
      markedAt: at,
    },
    meta: {
      _e: 'ReviewMark' as const,
      _v: 'v1' as const,
      _u: `${at}`.padStart(16, '0') + `${index}`.padStart(6, '0'),
      _d: false,
    },
  }));
  const ids = new Set(written.map(({ value }) => value.markId));
  return [...marks.filter(({ value }) => !ids.has(value.markId)), ...written];
};

export const pullRequestKey = (number: number) =>
  sourceKeyOf({ _tag: 'PullRequest', number });

export const contentsOf = (path: string): FileContents =>
  path.endsWith('.png')
    ? { _tag: 'Binary', size: 2048 }
    : {
        _tag: 'Text',
        text: `export const ${path.split('/').at(-1)?.split('.')[0]?.replaceAll('-', '_') ?? 'one'} = {\n  path: '${path}',\n  unchanged: true,\n};\n`,
      };
