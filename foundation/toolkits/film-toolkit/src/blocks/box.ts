import * as THREE from 'three';
import type { Colour } from '../theme/index.ts';
import type { Block } from './block.ts';
import { printOn } from './parts/on-colour.ts';
import { type Size, SIZES } from './parts/sizes.ts';
import { slab } from './parts/slab.ts';
import { word } from './parts/word.ts';

export const box = ({
  size = 'medium',
  colour,
  label,
  sound,
}: {
  readonly size?: Size | readonly [number, number, number];
  readonly colour?: Colour;
  readonly label?: string;
  readonly sound?: string;
} = {}): Block => {
  const measured: Block['size'] =
    typeof size === 'string' ? [SIZES[size], SIZES[size], SIZES[size]] : size;
  return {
    what: 'box',
    size: measured,
    colour,
    soft: 0.07,
    sound,
    needs: [],
    build: (workshop) => {
      const object = new THREE.Group();
      object.add(workshop.solid(slab(measured), { colour, rough: 0.55 }));
      if (label) {
        const [w, h, d] = measured;
        const print = word(workshop, label, {
          tall: Math.min(h * 0.32, 0.6),
          fits: w * 0.7,
          colour: printOn(colour),
        });
        print.position.set(0, h / 2, d / 2 + 0.004);
        object.add(print);
      }
      return { object };
    },
  };
};
