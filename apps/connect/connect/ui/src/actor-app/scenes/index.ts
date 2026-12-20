import { Scene } from '@kestack/kabuki/fake';
import { App, awayOf, isAllReached, outdatedBy, pendingOf } from '../index.ts';

const scene = Scene.for(App);

export const scenes = [
  scene.opens('Opens Connect while every part answers', {
    expect: isAllReached,
  }),
  scene.opens('Opens Connect while Cloud is away', {
    steps: [Scene.control('cloud', 'StopAnswering', {})],
    expect: (app) => awayOf(app).includes('Cloud'),
  }),
  scene.opens('Opens Connect while Cloud is slow to answer', {
    about:
      'Cloud holds its answer back, so its row waits, while the Connect server’s shows.',
    steps: [Scene.control('cloud', 'HoldAnswers', {})],
    expect: (app) =>
      pendingOf(app).join() === 'Cloud' && awayOf(app).length === 0,
    next: [
      scene('Cloud answers', {
        steps: [Scene.control('cloud', 'LetAnswersGo', {})],
        expect: isAllReached,
      }),
    ],
  }),
  scene.opens('Opens Connect while Connect server is away', {
    steps: [Scene.control('connectServer', 'StopAnswering', {})],
    expect: (app) => awayOf(app).includes('Connect server'),
  }),
  scene.opens('Opens Connect after Cloud released a major', {
    steps: [Scene.control('cloud', 'ReleaseMajor', {})],
    expect: (app) => outdatedBy(app).includes('Cloud'),
  }),
  scene.opens('Opens Connect after Connect server released a major', {
    steps: [Scene.control('connectServer', 'ReleaseMajor', {})],
    expect: (app) => outdatedBy(app).includes('Connect server'),
  }),
];
