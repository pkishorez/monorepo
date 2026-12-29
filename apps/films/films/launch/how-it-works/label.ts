import { custom, type Hex, word } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { plate } from '../heaven.ts';
import { model } from '../kit.ts';
import { flat } from './desk.ts';

const [ON, OFF]: readonly Hex[] = ['#55a566', '#b3aa98'];

/** The name of a computer, on a thin stem over its house. Its dot is green while it is online. */
export const nameLabel = (name: string, online: (t: number) => number) =>
  model([4, 2.4, 0.1], (shop, group) => {
    const print = word(shop, name, {
      tall: 0.92,
      colour: '#38372f',
      strong: true,
    });
    print.geometry.computeBoundingBox();
    const long = print.geometry.boundingBox!.max.x * 2;
    const wide = long + 1.35;
    const parts = [
      [flat(shop, new THREE.PlaneGeometry(0.07, 1.5), '#f8efdb'), 0, 0.75],
      [flat(shop, plate(wide, 1.12, 0.3), '#f8efdb'), 0, 1.95],
      [
        flat(shop, new THREE.CircleGeometry(0.2, 32), OFF!),
        -wide / 2 + 0.5,
        1.95,
      ],
      [
        flat(shop, new THREE.CircleGeometry(0.2, 32), ON!),
        -wide / 2 + 0.5,
        1.95,
      ],
      [print, 0.34, 1.95],
    ] as const;
    parts.forEach(([part, x, y], i) => {
      part.position.set(x, y, i * 0.002);
      part.renderOrder = 10 + i;
      group.add(part);
    });
    return (t) => shop.fade(parts[3][0], online(t));
  });

/** Lamplight in a room: it shines on what is near, and has no body. */
export const lamplight = (size: number) =>
  custom({
    size: [size, 0.1, 0.1],
    colour: '#ffb765',
    build: ({ solid }) => ({
      object: solid(new THREE.BoxGeometry(0.001, 0.001, 0.001), {
        colour: '#ffb765',
      }),
    }),
  });
