import { Locator, Scene, Step } from '@kestack/kabuki/fake';
import { pickerScenes } from '../children/actor-folder-picker/scenes/index.js';
import { Projects } from '../index.js';

const scene = Scene.for(Projects);

export const addingScenes = [
  scene('asks to add a project', {
    steps: [Step.click(Locator.role('button', { name: 'Add project' }))],
    see: [Locator.role('option', { name: 'code' })],
    next: [scene.child('picker', '1', pickerScenes)],
  }),
];
