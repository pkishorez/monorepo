import { Scene } from '@kestack/kabuki/fake';
import { FolderPicker } from '../index.js';
import { activeOf, listOf, openableOf, shownOf } from '../shared/index.js';

const scene = Scene.for(FolderPicker);

export const folderPickerScenes = [
  scene('goes into a folder', {
    steps: [scene.send({ _tag: 'FolderEntered', path: '~/code' })],
    expect: (one) => listOf(one)?.path === '~/code' && openableOf(one) === null,
    next: [
      scene('goes into a repository', {
        steps: [scene.send({ _tag: 'FolderEntered', path: '~/code/kestack' })],
        expect: (one) => openableOf(one) === '~/code/kestack',
        next: [
          scene('filters the folders', {
            steps: [scene.send({ _tag: 'FilterChanged', filter: 'PLAT' })],
            expect: (one) =>
              shownOf(one)
                .map(({ name }) => name)
                .join() === 'platform',
          }),
        ],
      }),
      scene('goes up to the top', {
        steps: [scene.send({ _tag: 'FolderEntered', path: '/' })],
        expect: (one) => listOf(one)?.path === '/',
      }),
    ],
  }),
  scene('goes deep into a folder with a long name', {
    steps: [
      scene.send({
        _tag: 'FolderEntered',
        path: '~/Documents/client-work-archive-with-a-very-long-folder-name/2026/design/experiments',
      }),
    ],
    expect: (one) => shownOf(one).length === 1,
  }),
  scene('shows hidden folders', {
    steps: [scene.send({ _tag: 'HiddenShown', shown: true })],
    expect: (one) => shownOf(one).some(({ hidden }) => hidden),
    next: [
      scene('highlights a hidden folder', {
        steps: [scene.send({ _tag: 'FolderPointed', path: '~/.config' })],
        expect: (one) => activeOf(one) === '~/.config',
      }),
    ],
  }),
];
