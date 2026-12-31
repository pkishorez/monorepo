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

const MANY = { wide: 1900, tall: 2000 } as const;
const AROUND = 0.62;
const TALL = 1.8;
const EDGE = 1.06;
const FALLS = 0.06;
const DRIFTS = 0.035;
const ABOVE = 0.75;
const BIG = { wide: 0.00056, tall: 0.0005 } as const;
const APART = [0.8191725134, 0.6710436067, 0.5497004779] as const;

const wrapped = (at: number) => {
  const round = TALL * 2;
  return ((((at + TALL) % round) + round) % round) - TALL;
};

export const letItSnow = (put: Put, now: Now, shape: Shape) => {
  const roll = dice(5);
  const flakes = Array.from({ length: MANY[shape] }, (_, i) => {
    const out = AROUND * Math.sqrt((i * APART[0]) % 1);
    const way = ((i * APART[1]) % 1) * Math.PI * 2;
    return {
      x: out * Math.sin(way),
      z: out * Math.cos(way),
      high: ((i * APART[2]) % 1) * TALL * 2,
      size: mix(0.6, 1.5, roll() ** 3),
      pace: mix(0.35, 0.8, roll()),
      sways: roll() * Math.PI * 2,
    };
  });
  put(
    'snow',
    custom({
      size: [1, 1, 1],
      build: (workshop) => {
        const mesh = workshop.many(
          new THREE.IcosahedronGeometry(1, 0),
          flakes.length,
          {
            colour: COLOURS.flake,
            glow: () => mix(0.35, 0.75, now.night),
            small: true,
          },
        );
        const into = mesh.instanceMatrix.array;
        let seen = { across: 0.35, up: 0.22, far: 48, turn: 0 };
        const ground = { below: 0.4, down: 0.4 };
        const way = new THREE.Vector3();
        mesh.onBeforeRender = (_, __, eye) => {
          mesh.matrixWorld.copy(eye.matrixWorld);
          if (!(eye instanceof THREE.PerspectiveCamera)) return;
          seen = viewOf(eye);
          ground.below = eye.position.y / seen.far;
          ground.down = -eye.getWorldDirection(way).y;
        };
        return {
          object: mesh,
          frame: () => {
            const { across, up, far, turn } = seen;
            const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
            const level = Math.sqrt(1 - ground.down ** 2);
            let shown = 0;
            for (const { x, z, high, size, pace, sways } of flakes) {
              const away = 1 - x * sin - z * cos;
              const swing = now.clock * pace + sways;
              const drift =
                DRIFTS *
                (Math.sin(swing) + 0.4 * Math.sin(swing * 2.3 + sways));
              const side = x * cos - z * sin + drift * up;
              if (Math.abs(side) > across * away * EDGE) continue;
              const flutter = DRIFTS * 0.5 * Math.cos(swing * 1.7);
              const rise = wrapped(high + flutter - now.clock * FALLS);
              if (Math.abs(rise) > away * EDGE) continue;
              const falls = ground.down - (rise / away) * up * level;
              const floor = falls > 0 ? (ground.below / falls) * ABOVE : away;
              const near = far * Math.min(1, floor / away);
              const big = size * BIG[shape] * near * Math.sqrt(away);
              const k = shown * 16;
              into[k] = into[k + 5] = into[k + 10] = big;
              into[k + 12] = side * near;
              into[k + 13] = rise * up * near;
              into[k + 14] = -away * near;
              into[k + 15] = 1;
              shown += 1;
            }
            mesh.count = shown;
            mesh.instanceMatrix.needsUpdate = true;
          },
        };
      },
    }),
    () => ({}),
  );
};
