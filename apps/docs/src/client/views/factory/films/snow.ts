import { custom } from '@kestack/film-toolkit';
import * as THREE from 'three';
import {
  COLOURS,
  dice,
  mix,
  type Now,
  type Put,
  type Shape,
  viewOf,
} from '../shared/index.ts';

const LAYERS = [0.4, 0.47, 0.54, 0.61, 0.68, 0.76, 0.84, 0.93, 1.03, 1.2, 1.4];
const EACH = { wide: 66, tall: 34 } as const;
const EDGE = 1.12;
const FALLS = 0.06;
const DRIFTS = 0.035;
const BIG = { wide: 0.00056, tall: 0.0005 } as const;
const APART = [0.7548776662, 0.5698402909] as const;

const wrapped = (at: number) =>
  ((((at + EDGE) % (EDGE * 2)) + EDGE * 2) % (EDGE * 2)) - EDGE;

export const letItSnow = (put: Put, now: Now, shape: Shape) => {
  const roll = dice(5);
  const flakes = LAYERS.flatMap((away, layer) =>
    Array.from({ length: EACH[shape] }, (_, i) => ({
      away,
      side: wrapped((i * APART[0] + layer * 0.37) * EDGE * 2),
      high: wrapped((i * APART[1] + layer * 0.61) * EDGE * 2),
      size: mix(0.6, 1.5, roll() ** 3),
      pace: mix(0.35, 0.8, roll()),
      sways: roll() * Math.PI * 2,
    })),
  );
  put(
    'snow',
    custom({
      size: [1, 1, 1],
      build: (workshop) => {
        const mesh = workshop.many(
          new THREE.OctahedronGeometry(1, 1),
          flakes.length,
          {
            colour: COLOURS.flake,
            glow: () => mix(0.35, 0.75, now.night),
            small: true,
          },
        );
        const spot = new THREE.Matrix4();
        let seen = { across: 0.35, up: 0.22, far: 48 };
        mesh.onBeforeRender = (_, __, eye) => {
          mesh.matrixWorld.copy(eye.matrixWorld);
          if (!(eye instanceof THREE.PerspectiveCamera)) return;
          seen = viewOf(eye);
        };
        return {
          object: mesh,
          frame: () => {
            const { across, up, far } = seen;
            flakes.forEach(({ away, side, high, size, pace, sways }, i) => {
              const swing = now.clock * pace + sways;
              const drift =
                DRIFTS *
                (Math.sin(swing) + 0.4 * Math.sin(swing * 2.3 + sways)) *
                (up / across);
              const flutter = DRIFTS * 0.5 * Math.cos(swing * 1.7);
              const x = wrapped(side + drift);
              const y = wrapped(high + flutter - (now.clock * FALLS) / away);
              const deep = away * far;
              const big = size * BIG[shape] * far * Math.sqrt(away);
              mesh.setMatrixAt(
                i,
                spot
                  .makeScale(big, big, big)
                  .setPosition(x * across * deep, y * up * deep, -deep),
              );
            });
            mesh.instanceMatrix.needsUpdate = true;
          },
        };
      },
    }),
    () => ({}),
  );
};
