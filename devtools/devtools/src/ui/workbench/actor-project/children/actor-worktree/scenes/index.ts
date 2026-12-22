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
    next: [
      scene('starts Connect without auth', {
        steps: [scene.click(button('Start all of connect'))],
        see: [
          link('Open cloud, Running'),
          link('Open auth, Stopped · fake · cloud, ui and launcher need this'),
          button('Start the rest'),
        ],
      }),
    ],
  }),
  scene('adds one more launcher', {
    steps: [scene.click(button('Add launcher'))],
    see: [link('Open launcher 3, Running')],
  }),
  scene('starts a launcher whose build takes a while', {
    steps: [
      Scene.control('workbenchServer', 'HoldBuilds', {}),
      scene.click(button('Start launcher 2')),
    ],
    see: [link('Open launcher 2, Starting…')],
    next: [
      scene('the build finishes', {
        steps: [Scene.control('workbenchServer', 'FinishBuilds', {})],
        see: [link('Open launcher 2, Running')],
      }),
    ],
  }),
  scene('the cloud stops by itself', {
    steps: [
      Scene.control('workbenchServer', 'Crash', {
        id: 'monorepo/feat-workbench/connect-cloud',
      }),
    ],
    see: [
      link('Open cloud, Failed · ui and launcher need this'),
      button('Try again cloud'),
    ],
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
