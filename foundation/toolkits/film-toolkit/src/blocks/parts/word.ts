import * as THREE from 'three';
import type { Colour, Hex } from '../../theme/index.ts';
import type { Workshop } from '../block.ts';
import { letters } from './letters.ts';

export const word = (
  { print }: Workshop,
  text: string,
  {
    tall = 0.4,
    fits = Number.POSITIVE_INFINITY,
    colour = 'ink',
    strong = false,
  }: {
    readonly tall?: number;
    readonly fits?: number;
    readonly colour?: Colour | Hex;
    readonly strong?: boolean;
  } = {},
): THREE.Mesh => {
  const { map, ratio } = letters(text, strong ? 'title' : 'words');
  const high = Math.min(tall, fits / ratio);
  return print(
    new THREE.PlaneGeometry(high * ratio, high),
    { as: 'ink', map },
    colour,
  );
};
