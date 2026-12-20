import { Scene } from '@kestack/kabuki/fake';
import {
  approvedScenes,
  bigReviewScenes,
  changedSinceScenes,
  emptyReviewScenes,
  failedReviewScenes,
  loadingReviewScenes,
  ownVerdictScenes,
  reviewScenes,
  verdictScenes,
  wholeRepositoryScenes,
} from '../children/actor-review/scenes/index.js';
import { Project } from '../index.js';
import {
  accountOf,
  branchRowsOf,
  compareSourceOf,
  readOf,
  shownPullRequestsOf,
  valueOf,
  worktreesOf,
} from '../shared/index.js';

const scene = Scene.for(Project);

const PULL_REQUEST = { _tag: 'PullRequest', number: 214 } as const;

const reviews = (name: string, next: ReturnType<typeof scene.route>) =>
  scene(name, {
    steps: [scene.send({ _tag: 'ReviewAsked', source: PULL_REQUEST })],
    next: [next],
  });

const count = (one: Parameters<typeof shownPullRequestsOf>[0]) =>
  shownPullRequestsOf(one)[0]?.pullRequests.length ?? 0;

const pullRequestScenes = [
  scene('shows every open one', {
    steps: [scene.send({ _tag: 'FilterChosen', filter: 'all' })],
    expect: (one) => count(one) === 4,
    next: [
      scene('filters them by text', {
        steps: [scene.send({ _tag: 'TextChanged', text: 'haptics' })],
        expect: (one) => count(one) === 1,
      }),
      scene('filters them to nothing', {
        steps: [scene.send({ _tag: 'TextChanged', text: 'nothing like it' })],
        expect: (one) => count(one) === 0,
      }),
    ],
  }),
  scene('shows my own', {
    steps: [scene.send({ _tag: 'FilterChosen', filter: 'mine' })],
    expect: (one) => count(one) === 1,
  }),
  reviews('reviews one', scene.route('Review', reviewScenes)),
];

const compareScenes = [
  scene('narrows Head to one commit', {
    steps: [
      scene.send({
        _tag: 'CommitChosen',
        side: 'head',
        commit: 'cfbbb28'.padEnd(40, '0'),
      }),
    ],
    expect: (one) => one.model.head.commit !== null,
    next: [
      scene('compares that commit alone', {
        steps: [scene.send({ _tag: 'OneCommitAsked' })],
        expect: (one) => one.model.base.commit?.endsWith('^') === true,
      }),
    ],
  }),
  scene('swaps Base and Head', {
    steps: [scene.send({ _tag: 'Swapped' })],
    expect: (one) => compareSourceOf(one)?.head === 'origin/main',
  }),
  scene('reviews the comparison', {
    steps: [
      scene.send({
        _tag: 'ReviewAsked',
        source: {
          _tag: 'Compare',
          base: 'origin/main',
          head: 'feat/connect-v2',
        },
      }),
    ],
    next: [scene.route('Review', reviewScenes)],
  }),
];

const branchScenes = [
  scene('shows the remote ones too', {
    steps: [scene.send({ _tag: 'RemoteShown', shown: true })],
    expect: (one) =>
      (valueOf(readOf(one, 'branches'))?.branches ?? []).some(
        ({ remote }) => remote,
      ),
  }),
  scene('hides the merged ones', {
    steps: [scene.send({ _tag: 'MergedHidden', hidden: true })],
    expect: (one) =>
      branchRowsOf(
        valueOf(readOf(one, 'branches'))?.branches ?? [],
        { hideMerged: true, text: '' },
        Date.now(),
      ).every(({ branch }) => !branch.merged),
  }),
  scene('compares a branch with the one it grew from', {
    steps: [
      scene.send({
        _tag: 'CompareAsked',
        base: 'main',
        head: 'feat/connect-v2',
      }),
    ],
    expect: (one) =>
      one.model.tab === 'compare' &&
      compareSourceOf(one)?.base === 'main' &&
      compareSourceOf(one)?.head === 'feat/connect-v2',
  }),
];

export const projectScenes = [
  scene('shows the pull requests waiting on me', {
    expect: (one) => count(one) === 2 && accountOf(one) !== null,
    next: pullRequestScenes,
  }),
  scene('shows what is uncommitted', {
    steps: [scene.send({ _tag: 'TabChosen', tab: 'uncommitted' })],
    expect: (one) =>
      worktreesOf(one).dirty.length === 2 &&
      worktreesOf(one).clean.length === 2,
    next: [
      scene('reviews a worktree', {
        steps: [
          scene.send({
            _tag: 'ReviewAsked',
            source: {
              _tag: 'Uncommitted',
              worktree: '/Users/ada/code/trees/connect-v2',
            },
          }),
        ],
      }),
    ],
  }),
  scene('compares two points', {
    steps: [
      scene.send({ _tag: 'TabChosen', tab: 'compare' }),
      scene.send({
        _tag: 'BranchChosen',
        side: 'head',
        branch: 'feat/connect-v2',
      }),
    ],
    expect: (one) =>
      compareSourceOf(one)?.base === 'origin/main' &&
      (valueOf(readOf(one, 'compared'))?.files.length ?? 0) > 0,
    next: compareScenes,
  }),
];

export const branchesScenes = [
  scene('shows how the branches grew', {
    steps: [scene.send({ _tag: 'TabChosen', tab: 'branches' })],
    expect: (one) => readOf(one, 'branches')._tag === 'Success',
    next: branchScenes,
  }),
];

export const cleanScenes = [
  scene('shows that nothing is uncommitted', {
    steps: [scene.send({ _tag: 'TabChosen', tab: 'uncommitted' })],
    expect: (one) =>
      readOf(one, 'uncommitted')._tag === 'Success' &&
      worktreesOf(one).dirty.length === 0,
  }),
  scene('reviews a branch against itself', {
    steps: [
      scene.send({
        _tag: 'ReviewAsked',
        source: { _tag: 'Compare', base: 'main', head: 'main' },
      }),
    ],
    next: [scene.route('Review', emptyReviewScenes)],
  }),
];

export const loadingScenes = [
  scene('waits for git and GitHub', {
    expect: (one) => readOf(one, 'pullRequests')._tag === 'Pending',
    next: [
      reviews(
        'reviews a pull request',
        scene.route('Review', loadingReviewScenes),
      ),
    ],
  }),
];

export const failedScenes = [
  scene('says git could not read it', {
    steps: [scene.send({ _tag: 'TabChosen', tab: 'branches' })],
    expect: (one) => readOf(one, 'branches')._tag === 'Failure',
  }),
  reviews(
    'reviews a pull request git can’t read',
    scene.route('Review', failedReviewScenes),
  ),
];

export const changedSinceProjectScenes = [
  reviews(
    'reviews the pull request again',
    scene.route('Review', changedSinceScenes),
  ),
];

export const signedOutScenes = [
  scene('says no GitHub account can read it', {
    expect: (one) =>
      readOf(one, 'pullRequests')._tag === 'Success' &&
      shownPullRequestsOf(one)[0]?.message !== null,
    next: [
      scene('still shows the branches', {
        steps: [scene.send({ _tag: 'TabChosen', tab: 'branches' })],
        expect: (one) => readOf(one, 'branches')._tag === 'Success',
      }),
    ],
  }),
];

export const offlineScenes = [
  scene('says the fetch failed, and shows what git has locally', {
    expect: (one) =>
      readOf(one, 'fetched')._tag === 'Failure' &&
      readOf(one, 'branches')._tag !== 'Failure',
    next: [
      scene('retries once git reaches origin', {
        steps: [
          Scene.control('devtoolsServer', 'GoOnline', {}),
          scene.send({ _tag: 'RefreshAsked' }),
        ],
        expect: (one) => readOf(one, 'fetched')._tag === 'Success',
      }),
    ],
  }),
];

export const wholeRepositoryProjectScenes = [
  reviews(
    'reviews a pull request in the whole repository',
    scene.route('Review', wholeRepositoryScenes),
  ),
];

export const bigProjectScenes = [
  reviews(
    'reviews a pull request with a big folder',
    scene.route('Review', bigReviewScenes),
  ),
];

export const verdictProjectScenes = [
  reviews(
    'reviews the pull request I reviewed whole',
    scene.route('Review', verdictScenes),
  ),
  scene('reviews my own pull request', {
    steps: [
      scene.send({
        _tag: 'ReviewAsked',
        source: { _tag: 'PullRequest', number: 212 },
      }),
    ],
    next: [scene.route('Review', ownVerdictScenes)],
  }),
];

export const approvedProjectScenes = [
  reviews(
    'reviews the pull request I approved',
    scene.route('Review', approvedScenes),
  ),
];
