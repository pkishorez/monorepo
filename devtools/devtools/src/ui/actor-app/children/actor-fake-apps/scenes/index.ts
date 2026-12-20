import { Scene } from '@kestack/kabuki/fake';
import { FakeApps, keptOf, readOf } from '../index.js';

const scene = Scene.for(FakeApps);
const server = (control: string) =>
  Scene.control('devtoolsServer', control, {});

const asks = scene('asks to add an app', {
  steps: [scene.send({ _tag: 'StartAsked' })],
  expect: (one) => one._tag === 'Choosing',
  next: [
    scene('chooses a folder that is not a path', {
      steps: [scene.send({ _tag: 'FolderChosen', folder: 'hybrid' })],
      expect: (one) => one._tag === 'Choosing' && one.state.refused !== null,
    }),
    scene('chooses a folder', {
      steps: [
        scene.send({
          _tag: 'FolderChosen',
          folder: '/code/kestack/apps/hybrid',
        }),
      ],
      expect: (one) => one._tag === 'Idle' && keptOf(one).length === 1,
    }),
    scene('closes the question', {
      steps: [scene.send({ _tag: 'Dismissed' })],
      expect: (one) => one._tag === 'Idle',
    }),
  ],
});

export const fakeAppsScenes = [asks];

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
