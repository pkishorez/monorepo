import { custom } from '@kestack/film-toolkit';
import * as THREE from 'three';
import {
  COLOURS,
  ease,
  flat,
  MINE,
  mix,
  type Now,
  pop,
  type Put,
  type Shape,
  SPRING,
  stand,
  viewOf,
} from '../../shared/index.ts';
import { SPRINGS } from './plan.ts';

const GORES = 12;
const PROFILE = [
  [0.16, -1.25],
  [0.42, -0.92],
  [0.78, -0.42],
  [0.97, 0.08],
  [0.98, 0.4],
  [0.82, 0.74],
  [0.5, 0.97],
  [0.001, 1.05],
] as const;
const ALL = [
  { x: -0.8, y: 0.62, size: 0.115, colour: MINE.strong },
  { x: -0.4, y: 0.82, size: 0.066, colour: SPRING.roofs[1] },
  { x: 0.4, y: 0.72, size: 0.09, colour: MINE.roof },
  { x: 0, y: 0.84, size: 0.06, colour: SPRING.roofs[2] },
  { x: 0.76, y: 0.62, size: 0.1, colour: MINE.soft },
] as const;
const FITS = {
  wide: { edge: 1.3, big: 1 },
  tall: { edge: 1.7, big: 0.62 },
} as const;
const DRIFTS = 0.004;
const BACK = 1.1;

const gores = (odd: number) => {
  const curve = new THREE.SplineCurve(
    PROFILE.map(([x, y]) => new THREE.Vector2(x, y)),
  ).getPoints(14);
  const wide = (Math.PI * 2) / GORES;
  return flat(
    Array.from(
      { length: GORES / 2 },
      (_, i) => new THREE.LatheGeometry(curve, 3, (i * 2 + odd) * wide, wide),
    ),
  );
};
const basket = () =>
  flat([
    new THREE.CylinderGeometry(0.17, 0.13, 0.24, 10).translate(0, -1.72, 0),
    ...[0, 1, 2, 3].map((i) =>
      new THREE.CylinderGeometry(0.012, 0.012, 0.4, 4).translate(
        Math.cos(i * 1.571) * 0.14,
        -1.42,
        Math.sin(i * 1.571) * 0.14,
      ),
    ),
  ]);

export const flyBalloons = (put: Put, now: Now, shape: Shape) => {
  const { edge, big } = FITS[shape];
  const wrapped = (x: number) =>
    ((((x + edge) % (edge * 2)) + edge * 2) % (edge * 2)) - edge;
  put(
    'balloons',
    custom({
      size: [1, 1, 1],
      build: (workshop) => {
        const paint = {
          rough: 1,
          shades: false,
          hazed: false,
          glow: () => 0.75 * ease(now.night, 0.3, 0.9),
        } as const;
        const made = [
          workshop.many(gores(0), ALL.length, {
            ...paint,
            colour: COLOURS.silk,
          }),
          workshop.many(gores(1), ALL.length, { ...paint, colour: MINE.pale }),
          workshop.many(basket(), ALL.length, { ...paint, colour: MINE.glass }),
        ] as const;
        const [striped, plain, held] = made;
        ALL.forEach(({ colour }, i) =>
          striped.setColorAt(i, new THREE.Color(colour)),
        );
        plain.instanceMatrix = held.instanceMatrix = striped.instanceMatrix;
        const into = striped.instanceMatrix.array;
        const eyes = new THREE.Matrix4();
        const spot = new THREE.Vector3();
        let view = { across: 0.6, up: 0.36, far: 80, turn: 0 };
        striped.onBeforeRender = (_, __, eye) => {
          if (!(eye instanceof THREE.PerspectiveCamera)) return;
          view = viewOf(eye);
          eyes.copy(eye.matrixWorld);
        };
        const object = new THREE.Group();
        object.add(...made);
        return {
          object,
          frame: (t) => {
            if (t < SPRINGS[0]) return;
            const deep = BACK * view.far;
            ALL.forEach(({ x, y, size }, i) => {
              const late = SPRINGS[0] + 0.1 + i * 0.05;
              const up = pop(t, late, late + 0.4, 0.8);
              const bob = Math.sin(now.clock * 0.5 + i * 2) * 0.012;
              const wide = size * big * view.up * deep * mix(0.4, 1, up);
              spot
                .set(
                  wrapped(
                    x * edge +
                      now.clock * DRIFTS +
                      (view.turn / (Math.PI * 2)) * edge * 2,
                  ) *
                    view.across *
                    deep,
                  (y + bob - 1.3 * (1 - up)) * view.up * deep,
                  -deep,
                )
                .applyMatrix4(eyes);
              stand(
                into,
                i,
                [spot.x, spot.y, spot.z],
                [wide, wide, wide],
                now.clock * 0.08 + i,
              );
            });
            striped.instanceMatrix.needsUpdate = true;
          },
        };
      },
    }),
    (t) => ({ scale: t > SPRINGS[0] + 0.1 ? 1 : 0 }),
  );
};
