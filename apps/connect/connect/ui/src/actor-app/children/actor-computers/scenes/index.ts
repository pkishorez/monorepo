import { Locator, Scene } from '@kestack/kabuki/fake';
import { scenes as computerScenes } from '../children/actor-computer/scenes/index.ts';
import { Computers, onlineComputers } from '../index.ts';

const scene = Scene.for(Computers);

export const scenes = [
  scene('lists the Computers Cloud knows', {
    expect: (computers) => onlineComputers(computers).length === 1,
    see: [Locator.text('Grace-Mini'), Locator.text('It was stopped')],
    next: [scene.child('computer', 'ada-macbook', computerScenes)],
  }),
];
