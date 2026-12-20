import { Scene } from '@kestack/kabuki/fake';
import { AddApp } from '../index.js';
import { activeOf, packagesOf, worktreesOf } from '../shared/index.js';

const scene = Scene.for(AddApp);

const CONNECT = {
  name: 'connect-v2',
  folder: '/Users/ada/code/trees/connect-v2',
  path: '~/code/trees/connect-v2',
  branch: 'feat/connect-v2',
  main: false,
};

export const addAppScenes = [
  scene('chooses a worktree', {
    steps: [scene.send({ _tag: 'WorktreeChosen', worktree: CONNECT })],
    expect: (one) =>
      one._tag === 'Packages' && packagesOf(one).apps.length === 3,
    next: [
      scene('filters the packages', {
        steps: [scene.send({ _tag: 'FilterChanged', filter: 'platform' })],
        expect: (one) =>
          packagesOf(one).apps.length === 0 &&
          packagesOf(one).others.length === 2,
      }),
      scene('highlights the next Fake App', {
        steps: [
          scene.send({
            _tag: 'EntryPointed',
            key: `${CONNECT.folder}/apps/hybrid`,
          }),
        ],
        expect: (one) => activeOf(one) === `${CONNECT.folder}/apps/hybrid`,
      }),
      scene('goes back to the worktrees', {
        steps: [scene.send({ _tag: 'WentBack', to: 'Worktrees' })],
        expect: (one) =>
          one._tag === 'Worktrees' && worktreesOf(one).length === 2,
      }),
    ],
  }),
];
