import { Scene } from '@kestack/kabuki/fake';
import { addAppScenes } from '../children/actor-add-app/scenes/index.js';
import { FakeApps, groupsOf, keptOf, readOf } from '../index.js';

const scene = Scene.for(FakeApps);
const server = (control: string) =>
  Scene.control('devtoolsServer', control, {});

const KESTACK = '/Users/ada/code/kestack';
const CONNECT = '/Users/ada/code/trees/connect-v2';

const worktree = (name: string, folder: string, branch: string) => ({
  name,
  folder,
  path: folder.replace('/Users/ada', '~'),
  branch,
  main: folder === KESTACK,
});

export const fakeAppsScenes = [
  scene('asks to add an app', {
    steps: [scene.send({ _tag: 'StartAsked' })],
    expect: (one) =>
      one._tag === 'Choosing' && one.children.addApp[0]?._tag === 'Projects',
    next: [
      scene('closes it', {
        steps: [scene.send({ _tag: 'Dismissed' })],
        expect: (one) => one._tag === 'Idle',
      }),
    ],
  }),
];

export const projectScenes = [
  scene('asks to add an app', {
    steps: [scene.send({ _tag: 'StartAsked' })],
    expect: (one) =>
      one._tag === 'Choosing' && one.children.addApp[0]?._tag === 'Worktrees',
    next: [
      scene.child('addApp', '1', addAppScenes),
      scene('picks an app it keeps', {
        steps: [
          scene.send('addApp', '1', {
            _tag: 'WorktreeChosen',
            worktree: worktree('connect-v2', CONNECT, 'feat/connect-v2'),
          }),
          scene.send('addApp', '1', {
            _tag: 'PackageChosen',
            folder: `${CONNECT}/apps/hybrid`,
          }),
        ],
        expect: (one) => one._tag === 'Idle' && keptOf(one).length === 3,
      }),
      scene('picks a new app', {
        steps: [
          scene.send('addApp', '1', {
            _tag: 'WorktreeChosen',
            worktree: worktree('kestack', KESTACK, 'main'),
          }),
          scene.send('addApp', '1', {
            _tag: 'PackageChosen',
            folder: `${KESTACK}/devtools/devtools`,
          }),
        ],
        expect: (one) => one._tag === 'Idle' && keptOf(one).length === 4,
      }),
    ],
  }),
  scene('sees its apps by Project and worktree', {
    expect: (one) =>
      groupsOf(one)
        .map(({ title }) => title)
        .join() === 'kestack › kestack,kestack › connect-v2,Other',
  }),
];

export const keptScenes = [
  scene('rebuilds one where it is', {
    steps: [
      server('HoldBuilds'),
      scene.send({ _tag: 'RebuildAsked', id: 'hybrid' }),
    ],
    expect: (one) => one.model.rebuilding.includes('hybrid'),
    next: [
      scene('the build finishes', {
        steps: [server('FinishBuilds')],
        expect: (one) => one.model.rebuilding.length === 0,
      }),
      scene('the build fails', {
        steps: [server('FailBuilds')],
        expect: (one) =>
          one.model.rebuilding.length === 0 && one.model.unbuilt !== null,
      }),
    ],
  }),
  scene('removes one no tab has open', {
    steps: [scene.send({ _tag: 'RemoveAsked', id: 'docs' })],
    expect: (one) => one.model.removing === null && keptOf(one).length === 2,
  }),
  scene('removes one a tab has open', {
    steps: [scene.send({ _tag: 'RemoveAsked', id: 'hybrid' })],
    expect: (one) =>
      one.model.removing === 'hybrid' && keptOf(one).length === 3,
    next: [
      scene('keeps it', {
        steps: [scene.send({ _tag: 'RemoveCancelled' })],
        expect: (one) =>
          one.model.removing === null && keptOf(one).length === 3,
      }),
      scene('removes it', {
        steps: [scene.send({ _tag: 'RemoveConfirmed' })],
        expect: (one) =>
          one.model.removing === null && keptOf(one).length === 2,
      }),
    ],
  }),
  scene('the DevTools Server stops answering', {
    steps: [server('StopAnswering')],
    expect: (one) => readOf(one)._tag === 'Failure' && keptOf(one).length === 3,
  }),
];

export const lostScenes = [
  scene('removes the one whose folder is gone', {
    steps: [scene.send({ _tag: 'RemoveAsked', id: 'hybrid' })],
    expect: (one) =>
      keptOf(one).length === 1 && keptOf(one)[0]?.where.found === true,
  }),
];
