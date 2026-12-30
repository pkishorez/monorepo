import { custom } from '@kestack/film-toolkit';
import * as THREE from 'three';
import {
  COLOURS,
  dice,
  mix,
  type Now,
  type Put,
  type Shape,
  span,
  viewOf,
} from '../shared/index.ts';

const LAYERS = [0.4, 0.47, 0.54, 0.61, 0.68, 0.76, 0.84, 0.93, 1.03, 1.2, 1.4];
const EACH = { wide: 66, tall: 34 } as const;
const EDGE = 1.12;
const FALLS = 0.06;
const DRIFTS = 0.035;
const BIG = { wide: 0.00056, tall: 0.0005 } as const;
const TAPS = 4;
const PUFF = 34;
const LASTS = 1.5;
const APART = [0.7548776662, 0.5698402909] as const;

const wrapped = (at: number) =>
  ((((at + EDGE) % (EDGE * 2)) + EDGE * 2) % (EDGE * 2)) - EDGE;

const burst = (age: number) => 1 - (1 - span(age, 0, LASTS)) ** 4;

const pushOf = (
  taps: Now['taps'],
  clock: number,
  x: number,
  y: number,
  wide: number,
) => {
  let [right, up] = [0, 0];
  for (const tap of taps) {
    const age = span(clock - tap.at, 0, LASTS);
    if (age === 1) continue;
    const [dx, dy] = [(x - tap.x) * wide, y - tap.y];
    const far = Math.hypot(dx, dy) + 0.001;
    const much =
      0.3 * Math.exp(-((far / 0.32) ** 2)) * Math.sin(Math.PI * Math.sqrt(age));
    right += ((dx / far) * much) / wide;
    up += (dy / far) * much;
  }
  return [right, up] as const;
};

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
  const puff = Array.from({ length: PUFF }, (_, i) => ({
    angle: ((i + roll() * 0.8) / PUFF) * Math.PI * 2,
    reach: mix(0.03, 0.2, roll()),
    size: mix(0.8, 2.1, roll() ** 2),
  }));
  put(
    'snow',
    custom({
      size: [1, 1, 1],
      build: (workshop) => {
        const mesh = workshop.many(
          new THREE.OctahedronGeometry(1, 1),
          flakes.length + TAPS * PUFF,
          {
            colour: COLOURS.flake,
            glow: () => mix(0.35, 0.75, now.night),
            small: true,
          },
        );
        const spot = new THREE.Matrix4();
        let seen = { across: 0.35, up: 0.22, far: 48 };
        const last = { turn: 0, tilt: 0 };
        const moved = { turn: 0, tilt: 0 };
        const way = new THREE.Vector3();
        mesh.onBeforeRender = (_, __, eye) => {
          mesh.matrixWorld.copy(eye.matrixWorld);
          if (!(eye instanceof THREE.PerspectiveCamera)) return;
          seen = viewOf(eye);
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
            flakes.forEach(({ away, side, high, size, pace, sways }, i) => {
              const shift = (away - 1) / away;
              const swing = now.clock * pace + sways;
              const drift =
                DRIFTS *
                (Math.sin(swing) + 0.4 * Math.sin(swing * 2.3 + sways)) *
                (up / across);
              const flutter = DRIFTS * 0.5 * Math.cos(swing * 1.7);
              const x = wrapped(side + drift + (moved.turn * shift) / across);
              const y = wrapped(
                high +
                  flutter -
                  (now.clock * FALLS) / away +
                  (moved.tilt * shift) / up,
              );
              const deep = away * far;
              const big = size * BIG[shape] * far * Math.sqrt(away);
              const [right, rise] = pushOf(
                now.taps,
                now.clock,
                x,
                y,
                across / up,
              );
              mesh.setMatrixAt(
                i,
                spot
                  .makeScale(big, big, big)
                  .setPosition(
                    (x + right) * across * deep,
                    (y + rise) * up * deep,
                    -deep,
                  ),
              );
            });
            for (let k = 0; k < TAPS; k += 1) {
              const tap = now.taps[k];
              const age = tap ? now.clock - tap.at : LASTS;
              const twist = tap?.at ?? 0;
              puff.forEach(({ angle, reach, size }, i) => {
                const deep = 0.4 * far;
                const left = 1 - span(age, 0.1, LASTS);
                const big = size * left * BIG[shape] * far * Math.sqrt(0.4);
                const out = reach * burst(age);
                const x =
                  (tap?.x ?? 0) * across + Math.cos(angle + twist) * out * up;
                const y =
                  ((tap?.y ?? 0) +
                    Math.sin(angle + twist) * out -
                    0.05 * age ** 2) *
                  up;
                mesh.setMatrixAt(
                  flakes.length + k * PUFF + i,
                  spot
                    .makeScale(big, big, big)
                    .setPosition(x * deep, y * deep, -deep),
                );
              });
            }
            mesh.instanceMatrix.needsUpdate = true;
          },
        };
      },
    }),
    () => ({}),
  );
};
