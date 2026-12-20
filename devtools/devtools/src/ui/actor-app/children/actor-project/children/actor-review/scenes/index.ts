import { Scene } from '@kestack/kabuki/fake';
import { Review } from '../index.js';
import {
  checkOf,
  openedFolderOf,
  progressIn,
  readOf,
  rowsIn,
  sectionsOf,
} from '../shared/index.js';
import type { FolderRow, Row } from '../shared/index.js';

const scene = Scene.for(Review);

const CHILDREN = 'devtools/devtools/src/ui/actor-app/children';
const SHAPE = `${CHILDREN}/actor-fake-apps/shape.ts`;
const FAKE_APPS = `${CHILDREN}/actor-fake-apps`;
const GENERATED = 'devtools/devtools/src/generated';

const opensFolder = (path: string) =>
  scene.send({ _tag: 'FolderDiffOpened', path });

const folderDiffScenes = [
  scene('reviews the whole folder, and opens the next one', {
    steps: [scene.send({ _tag: 'ReviewedNext' })],
    expect: (one) =>
      folderOf(rowsIn(one), 'actor-fake-apps')?.reviewed === 4 &&
      one.model.opened === `${CHILDREN}/actor-projects`,
  }),
  scene('closes one file in it', {
    steps: [scene.send({ _tag: 'SectionToggled', path: SHAPE })],
    expect: (one) =>
      sectionsOf(one).find(({ file }) => file.path === SHAPE)?.open === false,
  }),
];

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
  scene('opens a folder’s diff', {
    steps: [opensFolder(FAKE_APPS)],
    expect: (one) =>
      readOf(one, 'patch')._tag === 'Success' &&
      sectionsOf(one).length === 4 &&
      sectionsOf(one).every(({ open }) => open),
    next: folderDiffScenes,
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
      scene('opens the diff of the folder partly reviewed', {
        steps: [opensFolder(FAKE_APPS)],
        expect: (one) => {
          const folder = openedFolderOf(one);
          const sections = sectionsOf(one);
          return (
            folder !== undefined &&
            checkOf(folder) === 'some' &&
            sections.find(({ file }) => file.path === SHAPE)?.open === false &&
            sections.find(({ state }) => state === 'changed')?.open === true
          );
        },
      }),
    ],
  }),
];

export const bigReviewScenes = [
  scene('opens the diff of a folder of 300 files, every file closed', {
    steps: [opensFolder(GENERATED)],
    expect: (one) =>
      readOf(one, 'patch')._tag === 'Success' &&
      sectionsOf(one).length === 300 &&
      sectionsOf(one).every(({ open }) => !open),
    next: [
      scene('opens one file of it', {
        steps: [
          scene.send({
            _tag: 'SectionToggled',
            path: `${GENERATED}/part-000.ts`,
          }),
        ],
        expect: (one) =>
          sectionsOf(one).filter(({ open }) => open).length === 1,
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
