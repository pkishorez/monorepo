import { Locator, Scene } from '@kestack/kabuki/fake';
import { AppInstance } from '../index.js';

const scene = Scene.for(AppInstance);

const button = (name: string) => Locator.role('button', { name });

export const instanceScenes = [
  scene('stops it', {
    steps: [scene.click(button('Stop'))],
    see: [button('Start')],
  }),
  scene('runs it with the real Google', {
    steps: [scene.click(Locator.role('radio', { name: 'google' }))],
    see: [Locator.role('link', { name: 'Open auth, Running · google' })],
  }),
];
