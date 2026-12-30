import { Locator, Scene, Step } from '@kestack/kabuki/fake';
import { scenarioScenes } from '../children/actor-scenario/scenes/index.js';
import { Tests } from '../index.js';

const scene = Scene.for(Tests);

const button = (name: string) => Locator.role('button', { name });
const link = (name: string) => Locator.role('link', { name });
const PASSES = Step.control('workbenchServer', 'PassScenario', {});

export const testsScenes = [
  scene('plays them all', {
    steps: [Step.click(button('Play all'))],
    see: [
      link('Open First time, Sign in as Ada…'),
      link('Open Add an App, Sign in as Ada…'),
      link('Open Sign out, Waiting…'),
      button('Stop'),
    ],
    next: [
      scene('they all pass', {
        steps: [PASSES, PASSES, PASSES],
        see: [link('Open Sign out, Passed · 20 s'), button('Play all')],
      }),
      scene('the first one fails, and the rest go on', {
        steps: [
          Step.control('workbenchServer', 'FailScenario', {
            problem: 'Ada was not signed in.',
          }),
        ],
        see: [
          link('Open First time, Failed at “Sign in as Ada”'),
          link('Open Add an App, Sign in as Ada…'),
        ],
      }),
      scene('stops them', {
        steps: [Step.click(button('Stop'))],
        see: [link('Open Sign out, Stopped'), button('Play all')],
      }),
    ],
  }),
  scene('builds everything again, and plays them all', {
    steps: [
      Step.click(button('More for connect tests')),
      Step.click(Locator.role('menuitem', { name: 'Build and play all' })),
    ],
    see: [link('Open First time, Sign in as Ada…'), button('Stop')],
  }),
  scene('plays one part alone', {
    steps: [Step.click(button('Play all of Cleaning up'))],
    see: [
      link('Open Sign out, Sign in as Ada…'),
      link('Open First time, Passed · 32 s'),
      button('Stop'),
    ],
  }),
  scene('opens one that passed', {
    steps: [Step.click(link('Open First time, Passed · 32 s'))],
    see: [Locator.role('heading', { name: 'Start Connect on a Computer' })],
    next: [scene.route('Scenario', scenarioScenes)],
  }),
];
