import * as THREE from 'three';
import type { Colour } from '../theme/index.ts';
import type { Block } from './block.ts';
import { type Size, SIZES } from './parts/sizes.ts';

export const ball = ({
  size = 'small',
  colour,
  sound,
}: {
  readonly size?: Size;
  readonly colour?: Colour;
  readonly sound?: string;
} = {}): Block => {
  const wide = SIZES[size];
  return {
    what: 'ball',
    size: [wide, wide, wide],
    colour,
    soft: 0.14,
    bounce: 0.25,
    rolls: true,
    sound,
    needs: [],
    build: ({ solid }) => ({
      object: solid(
        new THREE.SphereGeometry(wide / 2, 96, 64).translate(0, wide / 2, 0),
        { colour, rough: 0.5 },
      ),
    }),
  };
};
