import { custom } from '@kestack/film-toolkit';
import * as THREE from 'three';
import {
  COLOURS,
  dice,
  ease,
  mix,
  type Now,
  type Put,
} from '../../shared/index.ts';
import { stays } from './plan.ts';

const MANY = 170;
const FROM = 9;
const LANDS = 0.7;

export const landSnow = (put: Put, now: Now) => {
  const roll = dice(41);
  const flakes = Array.from({ length: MANY }, () => ({
    x: mix(-20, 20, roll()),
    z: mix(-16, 16, roll()),
    size: mix(0.045, 0.085, roll() ** 2),
    takes: mix(8, 13, roll()),
    starts: roll(),
    sways: roll() * 6,
  }));
  put(
    'landing snow',
    custom({
      size: [1, 1, 1],
      build: (workshop) => {
        const mesh = workshop.many(new THREE.IcosahedronGeometry(1, 0), MANY, {
          colour: COLOURS.flake,
          glow: () => mix(0.35, 0.75, now.night),
          small: true,
        });
        const spot = new THREE.Matrix4();
        return {
          object: mesh,
          frame: () => {
            flakes.forEach(({ x, z, size, takes, starts, sways }, i) => {
              const age = (now.clock / takes + starts) % 1;
              const fall = Math.min(1, age / LANDS);
              const rests = ease(age, LANDS, 1);
              const swing = Math.sin(fall * 7 + sways) * 0.7 * (1 - fall * 0.4);
              const wide =
                size * mix(1, 2.1, rests) * (1 - ease(rests, 0.6, 1));
              const tall = age < LANDS ? wide : wide * 0.3;
              spot
                .makeScale(wide, tall, wide)
                .setPosition(x + swing, FROM * (1 - fall) + 0.03, z);
              mesh.setMatrixAt(i, spot);
            });
            mesh.instanceMatrix.needsUpdate = true;
          },
        };
      },
    }),
    (t) => ({ scale: stays(t) > 0.5 ? 1 : 0 }),
  );
};
