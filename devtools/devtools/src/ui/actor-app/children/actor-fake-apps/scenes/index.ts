import { Scene } from '@kestack/kabuki/fake';
import {
  FakeApps,
  FakeAppsView,
  readOf,
  recentOf,
  runningOf,
} from '../index.js';

const scene = Scene.for(FakeApps, { view: FakeAppsView });
const server = (control: string) =>
  Scene.control('devtoolsServer', control, {});

const folder = '/code/kestack/apps/hybrid';

const asks = scene('asks to start an app', {
  steps: [scene.send({ _tag: 'StartAsked' })],
  expect: (one) => one._tag === 'Choosing',
  next: [
    scene('chooses a folder', {
      steps: [
        server('HoldBuilds'),
        scene.send({ _tag: 'FolderChosen', folder }),
      ],
      expect: (one) => one._tag === 'Building' && one.state.line !== '',
      next: [
        scene('the build finishes', {
          steps: [server('FinishBuilds')],
          expect: (one) =>
            one._tag === 'Idle' &&
            runningOf(one).some((app) => app.folder === folder),
        }),
        scene('the build fails', {
          steps: [server('FailBuilds')],
          expect: (one) => one._tag === 'Failed',
          next: [
            scene('tries again and the build finishes', {
              steps: [
                server('FinishBuilds'),
                scene.send({ _tag: 'RetryAsked' }),
              ],
              expect: (one) =>
                one._tag === 'Idle' && runningOf(one).length === 1,
            }),
            scene('puts the failure away', {
              steps: [scene.send({ _tag: 'Dismissed' })],
              expect: (one) => one._tag === 'Idle',
            }),
          ],
        }),
        scene('cancels', {
          steps: [scene.send({ _tag: 'BuildCancelled' })],
          expect: (one) => one._tag === 'Idle' && runningOf(one).length === 0,
        }),
      ],
    }),
    scene('closes the question', {
      steps: [scene.send({ _tag: 'Dismissed' })],
      expect: (one) => one._tag === 'Idle',
    }),
  ],
});

export const fakeAppsScenes = [
  scene.isolated('Alone, with nothing running', {
    expect: (one) => readOf(one)._tag === 'Success',
    next: [asks],
  }),
  asks,
];

export const runningScenes = [
  scene('stops the first', {
    steps: [server('HoldStops'), scene.send({ _tag: 'StopAsked', folder })],
    expect: (one) =>
      one.model.stopping.includes(folder) && runningOf(one).length === 2,
    next: [
      scene('it stops', {
        steps: [server('FinishStops')],
        expect: (one) =>
          one.model.stopping.length === 0 && runningOf(one).length === 1,
      }),
      scene('the DevTools Server can’t stop it', {
        steps: [server('RefuseStops')],
        expect: (one) =>
          one.model.unstopped !== null && runningOf(one).length === 2,
        next: [
          scene('tries again and it stops', {
            steps: [
              server('FinishStops'),
              scene.send({ _tag: 'StopAsked', folder }),
            ],
            expect: (one) =>
              one.model.unstopped === null && runningOf(one).length === 1,
          }),
        ],
      }),
    ],
  }),
  scene('starts another', {
    steps: [
      server('HoldBuilds'),
      scene.send({ _tag: 'StartAsked' }),
      scene.send({ _tag: 'FolderChosen', folder: '/code/kestack/apps/slides' }),
    ],
    expect: (one) =>
      one._tag === 'Building' &&
      one.state.line !== '' &&
      runningOf(one).length === 2,
  }),
  scene('the DevTools Server stops answering', {
    steps: [server('StopAnswering')],
    expect: (one) =>
      readOf(one)._tag === 'Failure' && runningOf(one).length === 2,
  }),
];

export const recentScenes = [
  scene('starts one again', {
    steps: [server('HoldBuilds'), scene.send({ _tag: 'RecentChosen', folder })],
    expect: (one) =>
      one._tag === 'Building' &&
      one.state.line !== '' &&
      recentOf(one).length === 1,
    next: [
      scene('the build finishes', {
        steps: [server('FinishBuilds')],
        expect: (one) =>
          one._tag === 'Idle' &&
          runningOf(one).length === 1 &&
          recentOf(one).length === 1,
      }),
    ],
  }),
  scene('removes one from Recent', {
    steps: [scene.send({ _tag: 'ForgetAsked', folder })],
    expect: (one) => recentOf(one).length === 1,
  }),
];
