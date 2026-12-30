import { custom } from '@kestack/film-toolkit';
import * as THREE from 'three';
import {
  bulb,
  COLOURS,
  ease,
  flat,
  type Now,
  pop,
  type Put,
  type Shape,
} from '../shared/index.ts';
import { BEGINS, LAND, LAMP_SPOTS } from './world.ts';

const TALL = 5.4;
const ARM = 1.05;

const post = () => {
  const arc = new THREE.TorusGeometry(ARM / 2, 0.08, 10, 20, Math.PI);
  return flat([
    new THREE.CylinderGeometry(0.34, 0.42, 0.3, 24).translate(0, 0.15, 0),
    new THREE.CylinderGeometry(0.08, 0.13, TALL, 16).translate(0, TALL / 2, 0),
    arc.translate(ARM / 2, TALL, 0),
    new THREE.CylinderGeometry(0.1, 0.46, 0.34, 24, 1).translate(
      ARM,
      TALL - 0.1,
      0,
    ),
  ]);
};

export const lightStreets = (put: Put, now: Now, shape: Shape) => {
  LAMP_SPOTS[shape].forEach(({ x, z, turn, size }, i) => {
    const isFirst = size === 1;
    const from = isFirst ? 0.46 + i * 0.08 : BEGINS + 0.36 + i * 0.03;
    const at = (t: number) => ({
      x,
      z,
      y: LAND * ease(t, BEGINS, BEGINS + 0.45),
      scale: size * pop(t, from, from + 0.2, 1.2),
    });
    const on = () => ease(now.night, 0.76 + i * 0.025, 0.8 + i * 0.025);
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
};
