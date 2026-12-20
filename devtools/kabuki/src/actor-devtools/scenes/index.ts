import { Scene } from '@kestack/kabuki/fake';
import { scenes as worldScenes } from '../children/actor-world/scenes/index.ts';
import { Devtools } from '../index.ts';

const scene = Scene.for(Devtools);

export const scenes = [
  scene.opens('Opens over the notes app', {
    expect: (devtools) => devtools.model.size === 'half',
    next: [scene.child('world', worldScenes)],
  }),
];
