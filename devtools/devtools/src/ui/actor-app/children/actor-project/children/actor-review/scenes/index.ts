import { Scene } from '@kestack/kabuki/fake';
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

const patchOf = (one: One) => diffOf(one)?.data?.patch?.value._tag;

const filesOf = (one: One) => one.data?.files?.value;

const opened = (one: One, kind: 'file' | 'folder', path: string) =>
  one.model.opened?.kind === kind && one.model.opened.path === path;

const fileScenes = [
  scene('marks it viewed, and opens the next', {
    steps: [scene.send('diff', { _tag: 'ViewedNext' })],
    expect: (one) =>
      reviewedOf(one).includes(SHAPE) &&
      one.model.opened?.kind === 'file' &&
      one.model.opened.path !== SHAPE,
  }),
  scene('goes back to the one before', {
    steps: [scene.send({ _tag: 'PreviousAsked' })],
    expect: (one) => one.model.opened?.path !== SHAPE,
  }),
  scene('closes it', {
    steps: [scene.send('diff', { _tag: 'Closed' })],
    expect: (one) => one.model.opened === null && diffOf(one) === undefined,
  }),
];

const folderScenes = [
  scene('marks the open file viewed, and opens the next in the folder', {
    steps: [scene.send('diff', { _tag: 'ViewedNext' })],
    expect: (one) =>
      opened(one, 'folder', FAKE_APPS) &&
      reviewedOf(one).length === 1 &&
      diffOf(one)?.model.open !== reviewedOf(one)[0],
  }),
  scene('opens another file in it', {
    steps: [scene.send('diff', { _tag: 'SectionToggled', path: SHAPE })],
    expect: (one) => diffOf(one)?.model.open === SHAPE,
  }),
  scene('steps to the next file in it', {
    steps: [scene.send('diff', { _tag: 'NextAsked' })],
    expect: (one) =>
      opened(one, 'folder', FAKE_APPS) && diffOf(one)?.model.picked === true,
  }),
];

const swipeScenes = [
  scene('swipes a folder to review it', {
    steps: [scene.send('tree', { _tag: 'ReviewChosen', path: FAKE_APPS })],
    expect: (one) => opened(one, 'folder', FAKE_APPS),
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
    expect: (one) => one.children.tree.model.hideReviewed,
  }),
];

export const reviewScenes = [
  scene('opens a file’s diff', {
    steps: [scene.send('tree', { _tag: 'FileChosen', path: SHAPE })],
    expect: (one) => opened(one, 'file', SHAPE) && patchOf(one) === 'Success',
    next: fileScenes,
  }),
  scene('reviews a folder', {
    steps: [scene.send('tree', { _tag: 'ReviewChosen', path: FAKE_APPS })],
    expect: (one) =>
      opened(one, 'folder', FAKE_APPS) && patchOf(one) === 'Success',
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
      scene('reviews the folder partly reviewed', {
        steps: [scene.send('tree', { _tag: 'ReviewChosen', path: FAKE_APPS })],
        expect: (one) =>
          opened(one, 'folder', FAKE_APPS) && patchOf(one) === 'Success',
      }),
    ],
  }),
];

export const bigReviewScenes = [
  scene('reviews a folder of 300 files', {
    steps: [scene.send('tree', { _tag: 'ReviewChosen', path: GENERATED })],
    expect: (one) =>
      opened(one, 'folder', GENERATED) && patchOf(one) === 'Success',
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
              opened(one, 'folder', FAKE_APPS) && patchOf(one) === 'Pending',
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
