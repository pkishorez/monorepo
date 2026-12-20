import { Scene } from '@kestack/kabuki/fake';
import { FolderPicker } from '../index.js';
import { listOf, openableOf, shownOf } from '../shared/index.js';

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
];
