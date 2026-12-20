import { Scene } from '@kestack/kabuki/fake';
import { App, awayOf, isAllReached, outdatedBy } from '../index.ts';

const scene = Scene.for(App);

export const scenes = [
  scene.opens('Opens Todos while every part answers', {
    expect: isAllReached,
  }),
  scene.opens('Opens Todos while Connect UI is away', {
    steps: [Scene.control('connectUi', 'StopAnswering', {})],
    expect: (app) => awayOf(app).includes('Connect UI'),
  }),
  scene.opens('Opens Todos while Todos server is away', {
    steps: [Scene.control('todosServer', 'StopAnswering', {})],
    expect: (app) => awayOf(app).includes('Todos server'),
  }),
  scene.opens('Opens Todos after Connect UI released a major', {
    steps: [Scene.control('connectUi', 'ReleaseMajor', {})],
    expect: (app) => outdatedBy(app).includes('Connect UI'),
  }),
];
