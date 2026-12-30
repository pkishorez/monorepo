import { Scene } from '@kestack/kabuki/fake';
import { scenes as controlled } from '../children/actor-fakes/scenes/index.ts';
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

export const fakes = [
  scene('shows each Fake', { next: [scene.child('fakes', controlled)] }),
];
