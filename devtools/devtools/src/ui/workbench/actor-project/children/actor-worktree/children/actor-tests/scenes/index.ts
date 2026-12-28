import { Locator, Scene } from '@kestack/kabuki/fake';
import { scenarioScenes } from '../children/actor-scenario/scenes/index.js';
import { Tests } from '../index.js';

const scene = Scene.for(Tests);

const button = (name: string) => Locator.role('button', { name });
const link = (name: string) => Locator.role('link', { name });
const PASSES = Scene.control('workbenchServer', 'PassScenario', {});

export const testsScenes = [
  scene('plays them all', {
    steps: [scene.click(button('Play all'))],
    see: [
      link('Open Add an App, Sign in as Ada…'),
      link('Open First time, Waiting…'),
      button('Stop'),
    ],
    next: [
      scene('they all pass', {
        steps: [PASSES, PASSES, PASSES],
        see: [link('Open Sign out, Passed · 20 s'), button('Play all')],
      }),
      scene('the first one fails, and the rest are not played', {
        steps: [
          Scene.control('workbenchServer', 'FailScenario', {
            problem: 'Ada was not signed in.',
          }),
        ],
        see: [
          link('Open Add an App, Failed at “Sign in as Ada”'),
          link('Open First time, Not played: the one before it did not pass.'),
        ],
      }),
      scene('stops them', {
        steps: [scene.click(button('Stop'))],
        see: [link('Open Sign out, Stopped'), button('Play all')],
      }),
    ],
  }),
  scene('builds everything again, and plays them all', {
    steps: [
      scene.click(button('More for connect tests')),
      scene.click(Locator.role('menuitem', { name: 'Build and play all' })),
    ],
    see: [link('Open First time, Waiting…'), button('Stop')],
  }),
  scene('opens one that passed', {
    steps: [scene.click(link('Open First time, Passed · 32 s'))],
    see: [Locator.role('heading', { name: 'Start Connect on a Computer' })],
    next: [scene.route('Scenario', scenarioScenes)],
  }),
];
