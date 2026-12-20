import { Locator, Scene } from '@kestack/kabuki/fake';
import { Computer, greeting } from '../index.ts';

const scene = Scene.for(Computer);

export const scenes = [
  scene('says hello to it', {
    expect: (computer) => greeting(computer)?.startsWith('Hello from') === true,
    see: [Locator.text('Hello from http://fake')],
  }),
];
