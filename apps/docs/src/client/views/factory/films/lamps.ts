import { custom } from '@kestack/film-toolkit';
import * as THREE from 'three';
import {
  bulb,
  COLOURS,
  crowd,
  ease,
  flat,
  type Now,
  pop,
  type Put,
  type Shape,
} from '../shared/index.ts';
import { BEGINS, grown, GROWING, LAND, PITCH, PLATE } from './city/plan.ts';

const FIRST = {
  wide: [
    { x: -11.4, z: -0.6, turn: 15 },
    { x: 11.4, z: -1.4, turn: 170 },
  ],
  tall: [
    { x: -9.4, z: -4.8, turn: 15 },
    { x: 9, z: -4.8, turn: 170 },
  ],
} as const;
const BLOCKS = [-2, -1, 0, 1, 2];
const CORNER = PLATE / 2 - 0.7;
const CORNERS = BLOCKS.flatMap((i) =>
  BLOCKS.flatMap((j) =>
    [1, -1].map((side) => ({
      x: i * PITCH + side * CORNER,
      z: j * PITCH - side * CORNER * 0.7,
      turn: side > 0 ? 0 : Math.PI,
      size: 0.72,
    })),
  ),
).toSorted((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
const TALL = 5.4;
const ARM = 1.05;

const post = (fine = 1) => {
  const round = (sides: number) => Math.ceil(sides * fine);
  const arc = new THREE.TorusGeometry(
    ARM / 2,
    0.08,
    round(10),
    round(20),
    Math.PI,
  );
  return flat([
    new THREE.CylinderGeometry(0.34, 0.42, 0.3, round(24)).translate(
      0,
      0.15,
      0,
    ),
    new THREE.CylinderGeometry(0.08, 0.13, TALL, round(16)).translate(
      0,
      TALL / 2,
      0,
    ),
    arc.translate(ARM / 2, TALL, 0),
    new THREE.CylinderGeometry(0.1, 0.46, 0.34, round(24), 1).translate(
      ARM,
      TALL - 0.1,
      0,
    ),
  ]);
};

export const lightStreets = (put: Put, now: Now, shape: Shape) => {
  FIRST[shape].forEach(({ x, z, turn }, i) => {
    const at = (t: number) => ({
      x,
      z,
      y: LAND * ease(t, BEGINS, BEGINS + 0.45),
      scale:
        now.arrival === 1
          ? 1
          : Math.max(0, pop(now.arrival, 0.3 + i * 0.1, 0.8 + i * 0.1, 1.2)),
    });
    const on = () => ease(now.night, 0.4 + i * 0.05, 0.9 + i * 0.05);
    const side = (turn * Math.PI) / 180;
    put(
      `lamp post ${i}`,
      custom({
        size: [1, TALL, 1],
        build: (workshop) => ({
          object: workshop.solid(post(), {
            colour: COLOURS.steel,
            rough: 1,
          }),
        }),
      }),
      (t) => ({ ...at(t), turn }),
    );
    put(
      `lamp light ${i}`,
      bulb({
        radius: 0.27,
        reach: 1.7,
        colour: COLOURS.moonlight,
        shine: COLOURS.moonlight,
        shown: () => 0.38 * on(),
      }),
      (t) => {
        const { y, scale, ...rest } = at(t);
        return {
          ...rest,
          x: x + Math.cos(side) * ARM * scale,
          y: y + (TALL - 0.36) * scale,
          z: z - Math.sin(side) * ARM * scale,
          scale,
          glow: 6 * on(),
        };
      },
    );
  });
  put(
    'street lamps',
    crowd({
      shape: post(0.4),
      colour: COLOURS.steel,
      grown,
      during: GROWING,
      things: CORNERS,
    }),
    () => ({ y: LAND }),
  );
  put(
    'street lights',
    crowd({
      small: true,
      shape: new THREE.SphereGeometry(0.34, 8, 6).translate(
        ARM,
        TALL - 0.34,
        0,
      ),
      colour: COLOURS.moonlight,
      glow: () => 1.5 * ease(now.night, 0.4, 0.95),
      grown,
      during: GROWING,
      things: CORNERS,
    }),
    () => ({ y: LAND }),
  );
};
