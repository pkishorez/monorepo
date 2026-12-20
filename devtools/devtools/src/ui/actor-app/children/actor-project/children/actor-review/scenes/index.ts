import { Scene } from '@kestack/kabuki/fake';
import {
  optionsOf as treeOptionsOf,
  rowsIn,
} from '../children/actor-tree/index.js';
import { Review } from '../index.js';

const scene = Scene.for(Review);

type One = Parameters<
  NonNullable<NonNullable<Parameters<typeof scene>[1]>['expect']>
>[0];

const CHILDREN = 'devtools/devtools/src/ui/actor-app/children';
const FAKE_APPS = `${CHILDREN}/actor-fake-apps`;
const SHAPE = `${FAKE_APPS}/shape.ts`;
const ACTOR = `${FAKE_APPS}/actor.tsx`;
const GENERATED = 'devtools/devtools/src/generated';
const UNCHANGED = `${FAKE_APPS}/index.ts`;

const server = (control: string) =>
  Scene.control('devtoolsServer', control, {});

const marksOf = (one: One) => {
  const read = one.children.tree.data?.marks?.value;
  return read?._tag === 'Success' ? read.value : [];
};

const reviewedOf = (one: One) =>
  marksOf(one)
    .filter(({ reviewed }) => reviewed)
    .map(({ path }) => path);

const diffOf = (one: One) => one.children.diff;

const sectionOf = (one: One) =>
  one.model.opened?._tag === 'FolderReview' ? one.model.opened.section : null;

const rowsOf = (one: One) => {
  const { data, model } = one.children.tree;
  const files = data?.files;
  const marks = data?.marks;
  const folders = data?.folders;
  const options = data?.options;
  return model === undefined ||
    files === undefined ||
    marks === undefined ||
    folders === undefined ||
    options === undefined
    ? []
    : rowsIn({ data: { files, marks, folders, options }, model });
};

const shownInTree = (one: One, path: string) =>
  rowsOf(one).some((row) => row.path === path);

const followed = (one: One) => {
  const section = sectionOf(one);
  return (
    section !== null &&
    one.children.tree.props?.active === section &&
    shownInTree(one, section)
  );
};

const optionsOf = (one: One) => {
  const read = one.children.tree.data?.options?.value;
  return read?._tag === 'Success'
    ? treeOptionsOf({ data: { options: { value: read } } })
    : undefined;
};

const patchOf = (one: One) => diffOf(one)?.data?.patch?.value._tag;

const filesOf = (one: One) => one.data?.files?.value;

const opened = (
  one: One,
  kind: 'Diff' | 'FolderReview' | 'Contents',
  path: string,
) => one.model.opened?._tag === kind && one.model.opened.path === path;

const fileScenes = [
  scene('marks it viewed, and opens the next', {
    steps: [scene.send('diff', { _tag: 'ViewedNext' })],
    expect: (one) =>
      reviewedOf(one).includes(SHAPE) &&
      one.model.opened?._tag === 'Diff' &&
      one.model.opened.path !== SHAPE,
  }),
  scene('goes back to the one before', {
    steps: [scene.send({ _tag: 'PreviousAsked' })],
    expect: (one) => one.model.opened?.path !== SHAPE,
  }),
  scene('closes it', {
    steps: [scene.send('diff', { _tag: 'Closed' })],
    expect: (one) => one.model.opened === null && diffOf(one) === undefined,
    next: [
      scene('opens a file it does not change', {
        steps: [scene.send('tree', { _tag: 'FileChosen', path: UNCHANGED })],
        expect: (one) =>
          opened(one, 'Contents', UNCHANGED) &&
          one.children.contents?.data?.contents?.value._tag === 'Success',
        next: [
          scene('steps to the first changed file', {
            steps: [scene.send('contents', { _tag: 'NextAsked' })],
            expect: (one) => one.model.opened?._tag === 'Diff',
          }),
        ],
      }),
    ],
  }),
];

const folderScenes = [
  scene('marks the open file viewed, and opens the next in the folder', {
    steps: [scene.send('diff', { _tag: 'ViewedNext' })],
    expect: (one) =>
      opened(one, 'FolderReview', FAKE_APPS) &&
      reviewedOf(one).length === 1 &&
      sectionOf(one) !== reviewedOf(one)[0] &&
      followed(one),
  }),
  scene('opens another file in it', {
    steps: [scene.send('diff', { _tag: 'SectionToggled', path: SHAPE })],
    expect: (one) => sectionOf(one) === SHAPE && followed(one),
  }),
  scene('steps to the next file in it', {
    steps: [scene.send('diff', { _tag: 'NextAsked' })],
    expect: (one) =>
      opened(one, 'FolderReview', FAKE_APPS) &&
      sectionOf(one) !== SHAPE &&
      followed(one),
  }),
];

const swipeScenes = [
  scene('swipes a folder to review it', {
    steps: [scene.send('tree', { _tag: 'ReviewChosen', path: FAKE_APPS })],
    expect: (one) => opened(one, 'FolderReview', FAKE_APPS),
  }),
  scene('swipes a file to mark it not viewed', {
    steps: [
      scene.send('tree', { _tag: 'Marked', path: SHAPE, reviewed: false }),
    ],
    expect: (one) =>
      reviewedOf(one).length === 3 && !reviewedOf(one).includes(SHAPE),
  }),
  scene('hides the reviewed files', {
    steps: [scene.send('tree', { _tag: 'HideReviewedChosen', hidden: true })],
    expect: (one) => optionsOf(one)?.hideReviewed === true,
    next: [
      scene('dims the unchanged files', {
        steps: [
          scene.send('tree', { _tag: 'UnchangedChosen', unchanged: 'dim' }),
        ],
        expect: (one) => optionsOf(one)?.unchanged === 'dim',
      }),
      scene('shows the unchanged files undimmed', {
        steps: [
          scene.send('tree', { _tag: 'UnchangedChosen', unchanged: 'show' }),
        ],
        expect: (one) => optionsOf(one)?.unchanged === 'show',
      }),
    ],
  }),
];

export const reviewScenes = [
  scene('opens a file’s diff', {
    steps: [scene.send('tree', { _tag: 'FileChosen', path: SHAPE })],
    expect: (one) => opened(one, 'Diff', SHAPE) && patchOf(one) === 'Success',
    next: fileScenes,
  }),
  scene('reviews a folder', {
    steps: [scene.send('tree', { _tag: 'ReviewChosen', path: FAKE_APPS })],
    expect: (one) =>
      opened(one, 'FolderReview', FAKE_APPS) && patchOf(one) === 'Success',
    next: folderScenes,
  }),
  scene('marks a folder reviewed', {
    steps: [
      scene.send('tree', { _tag: 'Marked', path: FAKE_APPS, reviewed: true }),
    ],
    expect: (one) => reviewedOf(one).length === 4,
    next: swipeScenes,
  }),
];

export const changedSinceScenes = [
  scene('says what changed since my review', {
    expect: (one) =>
      marksOf(one).some(({ path }) => path === ACTOR) &&
      reviewedOf(one).length === 2,
    next: [
      scene('opens the file that changed', {
        steps: [scene.send('tree', { _tag: 'FileChosen', path: ACTOR })],
        expect: (one) => patchOf(one) === 'Success',
      }),
      scene('reloads while git is slow', {
        steps: [server('HoldChanges'), scene.send({ _tag: 'ReloadAsked' })],
        expect: (one) =>
          one.state?._tag === 'Reloading' && filesOf(one)?._tag === 'Success',
        next: [
          scene('git fails, and the reload says so', {
            steps: [server('FailChanges')],
            expect: (one) =>
              one.state?._tag === 'ReloadFailed' &&
              filesOf(one)?._tag !== 'Pending',
            next: [
              scene('retries, and git answers', {
                steps: [
                  server('AnswerChanges'),
                  scene.send({ _tag: 'ReloadAsked' }),
                ],
                expect: (one) => one.state?._tag === 'Idle',
              }),
            ],
          }),
          scene('the fetch fails, and the reload says so', {
            steps: [server('GoOffline'), server('AnswerChanges')],
            expect: (one) =>
              one.state?._tag === 'ReloadFailed' &&
              one.state.message.includes('github.com') &&
              filesOf(one)?._tag === 'Success',
          }),
        ],
      }),
      scene('reviews the folder partly reviewed', {
        steps: [scene.send('tree', { _tag: 'ReviewChosen', path: FAKE_APPS })],
        expect: (one) =>
          opened(one, 'FolderReview', FAKE_APPS) && patchOf(one) === 'Success',
      }),
    ],
  }),
];

const FOUNDATION = ['foundation', 'foundation/kabuki', 'foundation/kabuki/src'];

const TOP = 'devtools/devtools';

const openIn = (one: One, path: string) => {
  const row = rowsOf(one).find((found) => found.path === path);
  return row?.kind === 'folder' ? row.open : undefined;
};

const rightClick = scene.send('tree', {
  _tag: 'FolderOpenedByLevel',
  path: 'foundation',
});

const firstLevel = (one: One) =>
  openIn(one, 'foundation') === true &&
  openIn(one, 'foundation/kabuki') === false &&
  openIn(one, 'foundation/kabuki/src') === undefined;

const allOpen = (one: One) =>
  openIn(one, 'foundation') === true &&
  openIn(one, 'foundation/kabuki') === true &&
  openIn(one, 'foundation/kabuki/src') === true &&
  openIn(one, 'foundation/replica/src') === true;

export const wholeRepositoryScenes = [
  scene('shows the unchanged files too, a big unchanged folder open', {
    steps: [
      scene.send('tree', { _tag: 'UnchangedChosen', unchanged: 'show' }),
      ...FOUNDATION.map((path) =>
        scene.send('tree', { _tag: 'FolderToggled', path, open: true }),
      ),
    ],
    expect: (one) => {
      const files = filesOf(one);
      return (
        files?._tag === 'Success' &&
        files.value.context.filter((path) => path.startsWith('foundation/'))
          .length > 200
      );
    },
    next: [
      scene('right-clicks a folder: its first level only', {
        steps: [rightClick],
        expect: firstLevel,
        next: [
          scene('right-clicks it again: everything inside it open', {
            steps: [rightClick],
            expect: allOpen,
            next: [
              scene('right-clicks it once more: its first level again', {
                steps: [rightClick],
                expect: firstLevel,
              }),
            ],
          }),
        ],
      }),
    ],
  }),
  scene('reviews from the top folder, the tree following each file', {
    steps: [scene.send('tree', { _tag: 'ReviewChosen', path: TOP })],
    expect: (one) => opened(one, 'FolderReview', TOP) && followed(one),
    next: [
      scene('marks two viewed, and the tree shows the next', {
        steps: [
          scene.send('diff', { _tag: 'ViewedNext' }),
          scene.send('diff', { _tag: 'ViewedNext' }),
        ],
        expect: (one) =>
          reviewedOf(one).length === 2 &&
          sectionOf(one) === ACTOR &&
          followed(one),
      }),
    ],
  }),
  scene('points at a file, and reads its diff before it opens', {
    steps: [scene.send('tree', { _tag: 'FileHovered', path: SHAPE })],
    expect: (one) => one.model.opened === null,
    next: [
      scene('opens it', {
        steps: [scene.send('tree', { _tag: 'FileChosen', path: SHAPE })],
        expect: (one) =>
          opened(one, 'Diff', SHAPE) && patchOf(one) === 'Success',
      }),
    ],
  }),
];

export const bigReviewScenes = [
  scene('reviews a folder of 300 files', {
    steps: [scene.send('tree', { _tag: 'ReviewChosen', path: GENERATED })],
    expect: (one) =>
      opened(one, 'FolderReview', GENERATED) && patchOf(one) === 'Success',
    next: [
      scene('marks every file in it viewed', {
        steps: [
          scene.send('tree', {
            _tag: 'Marked',
            path: GENERATED,
            reviewed: true,
          }),
        ],
        expect: (one) => reviewedOf(one).length === 300,
      }),
    ],
  }),
];

export const loadingReviewScenes = [
  scene('waits for the changed files', {
    expect: (one) => filesOf(one)?._tag === 'Pending',
    next: [
      scene('git answers, and is slow to read a diff', {
        steps: [
          server('HoldDiffs'),
          server('AnswerChanges'),
          scene.send('tree', { _tag: 'FileChosen', path: SHAPE }),
        ],
        expect: (one) => patchOf(one) === 'Pending',
        next: [
          scene('reviews a folder while its diffs are slow', {
            steps: [
              scene.send('tree', { _tag: 'ReviewChosen', path: FAKE_APPS }),
            ],
            expect: (one) =>
              opened(one, 'FolderReview', FAKE_APPS) &&
              patchOf(one) === 'Pending',
          }),
        ],
      }),
    ],
  }),
];

export const failedReviewScenes = [
  scene('says git could not read the changes', {
    expect: (one) => filesOf(one)?._tag === 'Failure',
  }),
];

export const emptyReviewScenes = [
  scene('says nothing differs', {
    expect: (one) => {
      const read = filesOf(one);
      return read?._tag === 'Success' && read.value.files.length === 0;
    },
  }),
];

const myReviewOf = (one: One) => {
  const read = filesOf(one);
  return read?._tag === 'Success'
    ? (read.value.reviewer?.myReview ?? null)
    : null;
};

const sendingOf = (one: One) => one.data?.sending?.value ?? [];

const dialogOpen = (one: One) => one.model.verdict.open;

const sent = (verdict: string) => (one: One) =>
  !dialogOpen(one) &&
  one.model.verdict.text === '' &&
  myReviewOf(one)?.verdict === verdict;

const COMMENT = 'The picker keys feel right. Name the second filter.';

export const verdictScenes = [
  scene('offers to send a review, every file reviewed', {
    expect: (one) =>
      reviewedOf(one).length > 0 &&
      myReviewOf(one) === null &&
      !dialogOpen(one),
    next: [
      scene('opens the review', {
        steps: [scene.send({ _tag: 'VerdictAsked' })],
        expect: (one) =>
          dialogOpen(one) && one.model.verdict.chosen === 'approved',
        next: [
          scene('approves while GitHub is slow', {
            steps: [
              server('HoldReviews'),
              scene.send({ _tag: 'VerdictTyped', text: COMMENT }),
              scene.send({ _tag: 'VerdictSent' }),
            ],
            expect: (one) =>
              dialogOpen(one) &&
              sendingOf(one).some(({ status }) => status === 'pending'),
            next: [
              scene('GitHub refuses it, and says why', {
                steps: [server('RefuseReviews')],
                expect: (one) =>
                  dialogOpen(one) &&
                  one.model.verdict.text === COMMENT &&
                  sendingOf(one).some(({ status }) => status === 'failed'),
                next: [
                  scene('retries, and GitHub takes it', {
                    steps: [
                      server('AnswerReviews'),
                      scene.send({ _tag: 'VerdictSent' }),
                    ],
                    expect: sent('approved'),
                  }),
                ],
              }),
            ],
          }),
          scene('requests changes', {
            steps: [
              scene.send({
                _tag: 'VerdictChosen',
                verdict: 'changes-requested',
              }),
              scene.send({ _tag: 'VerdictTyped', text: COMMENT }),
              scene.send({ _tag: 'VerdictSent' }),
            ],
            expect: sent('changes-requested'),
          }),
          scene('closes it, and keeps what I typed', {
            steps: [
              scene.send({ _tag: 'VerdictTyped', text: COMMENT }),
              scene.send({ _tag: 'VerdictDismissed' }),
              scene.send({ _tag: 'VerdictAsked' }),
            ],
            expect: (one) =>
              dialogOpen(one) && one.model.verdict.text === COMMENT,
          }),
        ],
      }),
    ],
  }),
];

export const ownVerdictScenes = [
  scene('opens the review of my own pull request', {
    steps: [scene.send({ _tag: 'VerdictAsked' })],
    expect: (one) =>
      dialogOpen(one) && one.model.verdict.chosen === 'commented',
  }),
];

export const approvedScenes = [
  scene('says I approved it', {
    expect: (one) => myReviewOf(one)?.verdict === 'approved',
  }),
];
