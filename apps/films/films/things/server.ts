import { custom, slab, word } from '@kestack/film-toolkit';
import * as THREE from 'three';
import land from '../sounds/land-wood-big.flac?url';

const [WIDE, DEEP, DRAWER, GAP] = [3, 2.4, 0.96, 0.05];

/** A server: three drawers, a small lamp on each, and an opening on top. */
export const server = (label = 'Server') =>
  custom({
    size: [WIDE, DRAWER * 3 + GAP * 2, DEEP],
    colour: 'green',
    sound: land,
    build: (workshop) => {
      const { solid } = workshop;
      const object = new THREE.Group();
      for (const floor of [0, 1, 2]) {
        const y = floor * (DRAWER + GAP);
        const drawer = solid(slab([WIDE, DRAWER, DEEP], { edge: 0.06 }));
        const lamp = solid(
          slab([0.16, 0.05, 0.16], { corner: 0.08, edge: 0.02 }).rotateX(
            Math.PI / 2,
          ),
          { colour: 'green', lamp: true },
        );
        drawer.position.y = y;
        lamp.position.set(WIDE / 2 - 0.42, y + DRAWER / 2, DEEP / 2 - 0.01);
        object.add(drawer, lamp);
      }
      const opening = solid(
        slab([1.3, 0.02, 1.3], { corner: 0.65, edge: 0.01 }),
        {
          colour: 'dark',
        },
      );
      opening.position.y = DRAWER * 3 + GAP * 2 - 0.005;
      const name = word(workshop, label, { tall: 0.34, colour: 'dark' });
      name.position.set(
        -WIDE / 2 + 0.8,
        DRAWER * 2.5 + GAP * 2,
        DEEP / 2 + 0.004,
      );
      object.add(opening, name);
      return { object };
    },
  });
