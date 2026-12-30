import { Locator, Scene, Step } from '@kestack/kabuki/fake';
import { Scenario } from '../index.js';

const scene = Scene.for(Scenario);

const button = (name: string) => Locator.role('button', { name });

export const scenarioScenes = [
  scene('looks closely at the first picture', {
    steps: [Step.click(button('Open picture 1 of step 1, Laptop'))],
    see: [
      Locator.role('dialog', { name: 'Gallery' }),
      Locator.text('Laptop · 1. Sign in as Ada'),
    ],
    next: [
      scene('goes on to the next step’s', {
        steps: [Step.click(button('Next'))],
        see: [Locator.text('Laptop · 2. Start Connect on a Computer')],
      }),
    ],
  }),
  scene('plays it again', {
    steps: [Step.click(button('Play again'))],
    see: [button('Stop'), Locator.text('Playing…')],
    next: [
      scene('it fails, and leaves its browsers open to look at', {
        steps: [
          Step.control('workbenchServer', 'FailScenario', {
            problem: 'Ada was not signed in.',
          }),
        ],
        see: [
          Locator.text('Ada was not signed in.'),
          Locator.role('link', { name: 'Look at them' }),
        ],
      }),
    ],
  }),
];
