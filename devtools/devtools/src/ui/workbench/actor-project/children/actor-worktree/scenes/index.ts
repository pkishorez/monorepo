import { Locator, Scene } from '@kestack/kabuki/fake';
import { instanceScenes } from '../children/actor-app-instance/scenes/index.js';
import { Worktree } from '../index.js';

const scene = Scene.for(Worktree);

const button = (name: string) => Locator.role('button', { name });
const link = (name: string) => Locator.role('link', { name });

export const worktreeScenes = [
  scene('stops everything', {
    steps: [scene.click(button('Stop all'))],
    see: [button('Start all'), link('Open cloud, Stopped')],
  }),
  scene('adds one more launcher', {
    steps: [scene.click(button('Add launcher'))],
    see: [link('Open launcher 3, Running')],
  }),
  scene('a mistake is saved in its workbench.ts', {
    steps: [
      Scene.control('workbenchServer', 'BreakWorkbench', {
        project: 'monorepo',
        worktree: 'feat-workbench',
      }),
      scene.send({ _tag: 'CheckedAgain' }),
    ],
    see: [
      Locator.text('Couldn’t read its workbench.ts.'),
      button('Check again'),
    ],
  }),
  scene('opens auth', {
    steps: [scene.click(link('Open auth, Running · fake'))],
    next: [scene.route('Instance', instanceScenes)],
  }),
];
