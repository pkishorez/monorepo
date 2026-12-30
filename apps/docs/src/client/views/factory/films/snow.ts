import { custom } from '@kestack/film-toolkit';
import * as THREE from 'three';
import {
  COLOURS,
  dice,
  mix,
  type Now,
  type Put,
  type Shape,
} from '../shared/index.ts';

const LAYERS = [0.42, 0.52, 0.64, 0.78, 0.95, 1.3];
const EACH = { wide: 64, tall: 38 } as const;
const EDGE = 1.12;
const FALLS = 0.085;
const DRIFTS = 0.05;
const BIG = { wide: 0.00115, tall: 0.0009 } as const;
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
      size: mix(0.55, 1.35, roll() ** 1.5),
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
        const seen = { across: 0.35, up: 0.22, far: 48 };
        const last = { turn: 0, tilt: 0 };
        const moved = { turn: 0, tilt: 0 };
        const way = new THREE.Vector3();
        mesh.onBeforeRender = (_, __, eye) => {
          mesh.matrixWorld.copy(eye.matrixWorld);
          if (!(eye instanceof THREE.PerspectiveCamera)) return;
          seen.up = Math.tan(THREE.MathUtils.degToRad(eye.fov) / 2);
          seen.across = seen.up * eye.aspect;
          seen.far = eye.position.length();
          eye.getWorldDirection(way);
          const turn = Math.atan2(-way.x, -way.z);
          const tilt = Math.asin(-way.y);
          moved.turn += Math.atan2(
            Math.sin(turn - last.turn),
            Math.cos(turn - last.turn),
          );
          moved.tilt += tilt - last.tilt;
          Object.assign(last, { turn, tilt });
        };
        return {
          object: mesh,
          frame: () => {
            const { across, up, far } = seen;
            flakes.forEach(({ away, side, high, size, sways }, i) => {
              const shift = (away - 1) / away;
              const drift =
                DRIFTS * Math.sin(now.clock * 0.5 + sways) * (up / across);
              const x = wrapped(side + drift + (moved.turn * shift) / across);
              const y = wrapped(
                high - (now.clock * FALLS) / away + (moved.tilt * shift) / up,
              );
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
