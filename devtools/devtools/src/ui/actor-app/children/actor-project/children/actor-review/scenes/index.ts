import { Scene } from '@kestack/kabuki/fake';
import { Review } from '../index.js';
import { checkOf, progressIn, readOf, rowsIn } from '../shared/index.js';
import type { FolderRow, Row } from '../shared/index.js';

const scene = Scene.for(Review);

const CHILDREN = 'devtools/devtools/src/ui/actor-app/children';
const SHAPE = `${CHILDREN}/actor-fake-apps/shape.ts`;

const folderOf = (rows: ReadonlyArray<Row>, name: string) =>
  rows.find(
    (row): row is FolderRow =>
      row.kind === 'folder' && row.folder.name === name,
  );

const diffScenes = [
  scene('reviews it, and opens the next one', {
    steps: [scene.send({ _tag: 'ReviewedNext' })],
    expect: (one) =>
      progressIn(one).states.get(SHAPE) === 'reviewed' &&
      one.model.opened !== SHAPE,
  }),
  scene('goes back to the one before', {
    steps: [scene.send({ _tag: 'PreviousAsked' })],
    expect: (one) => one.model.opened !== SHAPE,
  }),
  scene('closes it', {
    steps: [scene.send({ _tag: 'DiffClosed' })],
    expect: (one) => one.model.opened === null,
  }),
];

export const reviewScenes = [
  scene('opens a file’s diff', {
    steps: [scene.send({ _tag: 'FileOpened', path: SHAPE })],
    expect: (one) => readOf(one, 'patch')._tag === 'Success',
    next: diffScenes,
  }),
  scene('marks a folder reviewed', {
    steps: [
      scene.send({
        _tag: 'Marked',
        paths: [
          `${CHILDREN}/actor-fake-apps/actor.tsx`,
          SHAPE,
          `${CHILDREN}/actor-fake-apps/view/app-row.tsx`,
          `${CHILDREN}/actor-fake-apps/view/view.tsx`,
        ],
        reviewed: true,
      }),
    ],
    expect: (one) =>
      folderOf(rowsIn(one), 'actor-fake-apps')?.reviewed === 4 &&
      progressIn(one).reviewed === 4,
  }),
  scene('shows the changes only', {
    steps: [scene.send({ _tag: 'ShownChosen', shown: 'changes' })],
    expect: (one) =>
      rowsIn(one).every(
        (row) => row.kind === 'folder' || row.leaf.file !== null,
      ),
  }),
];

export const changedSinceScenes = [
  scene('says what changed since my review', {
    expect: (one) =>
      progressIn(one).changed === 1 &&
      progressIn(one).reviewed === 1 &&
      checkOf(folderOf(rowsIn(one), 'actor-fake-apps')!) === 'some',
    next: [
      scene('opens the file that changed', {
        steps: [
          scene.send({
            _tag: 'FileOpened',
            path: `${CHILDREN}/actor-fake-apps/actor.tsx`,
          }),
        ],
        expect: (one) => readOf(one, 'patch')._tag === 'Success',
      }),
    ],
  }),
];

export const loadingReviewScenes = [
  scene('waits for the changed files', {
    expect: (one) => readOf(one, 'files')._tag === 'Pending',
  }),
];

export const failedReviewScenes = [
  scene('says git could not read the changes', {
    expect: (one) => readOf(one, 'files')._tag === 'Failure',
  }),
];
