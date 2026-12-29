import { custom } from '@kestack/film-toolkit';
import * as THREE from 'three';
import land from '../sounds/land-wood.flac?url';

/** Any three.js object, painted with the film's own light. */
export const ring = custom({
  size: [2.2, 2.2, 0.6],
  colour: 'violet',
  sound: land,
  build: ({ solid }) => ({
    object: solid(
      new THREE.TorusGeometry(0.82, 0.28, 48, 160).translate(0, 1.1, 0),
      { colour: 'violet' },
    ),
  }),
});
