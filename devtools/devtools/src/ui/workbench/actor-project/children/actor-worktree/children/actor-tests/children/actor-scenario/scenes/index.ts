import { Locator, Scene } from '@kestack/kabuki/fake';
import { Scenario } from '../index.js';

const scene = Scene.for(Scenario);

const button = (name: string) => Locator.role('button', { name });

export const scenarioScenes = [
  scene('plays it again', {
    steps: [scene.click(button('Play again'))],
    see: [button('Stop'), Locator.text('Playing…')],
    next: [
      scene('it fails, and leaves its apps open to look at', {
        steps: [
          Scene.control('workbenchServer', 'FailScenario', {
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
