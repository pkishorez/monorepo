import { Locator, Scene } from '@kestack/kabuki/fake';
import { Library, LibraryView } from '../index.ts';

const scene = Scene.for(Library, { view: LibraryView });

export const scenes = [
  scene.opens('Opens Library, with nothing in it yet', {
    see: [
      Locator.text('No videos yet'),
      Locator.role('button', { name: 'Add a video' }),
    ],
  }),
];
