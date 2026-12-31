import { Locator, Scene, Step } from '@kestack/kabuki/fake';
import { scenes as controlled } from '../children/actor-fakes/scenes/index.ts';
import { scenes as told } from '../children/actor-flows/scenes/index.ts';
import {
  carded as played,
  whole as all,
} from '../children/actor-play/scenes/index.ts';
import { FakeMode } from '../index.ts';

const scene = Scene.for(FakeMode);

export const carded = [
  scene('plays from the card', { next: [scene.child('play', played)] }),
];

export const whole = [
  scene('plays from the tab', { next: [scene.child('play', all)] }),
];

const button = (name: string) => Locator.role('button', { name });

export const storied = [
  scene('plays flows', { next: [scene.child('flows', told)] }),
  scene('turns to the Scenes it still has', {
    steps: [
      Step.click(button('All of DevTools')),
      Step.click(button('Scenes and Moves')),
    ],
    see: [button('Play all')],
    next: [
      scene('and back', {
        steps: [Step.click(button('Flows'))],
        see: [button('Run all')],
      }),
    ],
  }),
];

export const fakes = [
  scene('shows each Fake', { next: [scene.child('fakes', controlled)] }),
];
