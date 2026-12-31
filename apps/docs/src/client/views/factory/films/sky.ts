import { custom } from '@kestack/film-toolkit';
import * as THREE from 'three';
import {
  cloud,
  ease,
  flat,
  hang,
  mix,
  moon,
  type Now,
  type Place,
  type Put,
  type Shape,
  sun,
} from '../shared/index.ts';

const SKY = {
  wide: { sun: -0.62, moon: 0.62, top: 0.86, size: 0.105 },
  tall: { sun: -0.42, moon: 0.46, top: 0.74, size: 0.062 },
} as const;

type Cloud = readonly [x: number, y: number, size: number];

const CLOUDS = {
  wide: [
    [-1.16, 0.68, 0.038],
    [-0.5, 0.63, 0.033],
    [-0.16, 0.85, 0.046],
    [0.24, 0.66, 0.029],
    [0.7, 0.82, 0.044],
    [0.98, 0.64, 0.033],
  ],
  tall: [
    [-1.3, 0.62, 0.021],
    [-0.5, 0.67, 0.018],
    [0.1, 0.83, 0.025],
    [0.62, 0.6, 0.017],
    [1.1, 0.77, 0.023],
  ],
} as const satisfies Record<Shape, readonly Cloud[]>;

const EDGE = { wide: 1.35, tall: 1.75 } as const;
const GONE = 2;
const DROPS = 0.32;
const DRIFTS = 0.006;
const BACK = { orbs: 1.5, clouds: 1.4 } as const;

const craters = () => {
  const shapes = new THREE.Group();
  for (const [x, y, size] of [
    [-0.42, 0.3, 0.25],
    [0.35, 0.5, 0.15],
    [0.4, -0.3, 0.29],
    [-0.3, -0.5, 0.14],
  ] as const) {
    const z = Math.sqrt(1 - x ** 2 - y ** 2);
    const mark = new THREE.Mesh(new THREE.SphereGeometry(size, 24, 16));
    mark.position.set(x, y, z);
    mark.lookAt(x * 2, y * 2, z * 2);
    mark.scale.z = 0.12;
    mark.updateMatrix();
    shapes.add(mark);
  }
  return shapes.children.map((mark) =>
    (mark as THREE.Mesh).geometry.applyMatrix4(mark.matrix),
  );
};

export const openSky = (put: Put, now: Now, shape: Shape) => {
  const { sun: day, moon: night, top, size } = SKY[shape];
  const orbit =
    (across: () => number): Place =>
    () => ({
      x: across(),
      y: top - DROPS * across() ** 2,
      back: BACK.orbs,
      size,
    });
  put(
    'sun',
    sun(orbit(() => mix(day, GONE, ease(now.night, 0, 0.62)))),
    () => ({ scale: now.night < 0.62 ? 1 : 0 }),
  );
  put(
    'moon',
    moon(
      orbit(() => mix(-GONE, night, ease(now.night, 0.36, 1))),
      flat(craters()),
    ),
    () => ({ scale: now.night > 0.36 ? 1 : 0 }),
  );

  const puffy = cloud(2.3);
  const edge = EDGE[shape];
  const wrapped = (x: number) =>
    ((((x + edge) % (edge * 2)) + edge * 2) % (edge * 2)) - edge;
  CLOUDS[shape].forEach(([x, y, big], i) => {
    put(
      `cloud ${i}`,
      custom({
        size: [1, 1, 1],
        build: (workshop) => {
          const object = workshop.solid(puffy, {
            colour: 'frame',
            rough: 1,
            glow: () => 0.2,
            shades: false,
            hazed: false,
          });
          hang(object, ({ turn }) => ({
            x: wrapped(
              x + now.clock * DRIFTS + (turn / (Math.PI * 2)) * edge * 2,
            ),
            y,
            back: BACK.clouds,
            size: big,
          }));
          return { object };
        },
      }),
      () => ({}),
    );
  });
};
