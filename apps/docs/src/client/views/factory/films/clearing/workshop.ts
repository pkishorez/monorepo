import { custom, slab } from '@kestack/film-toolkit';
import * as THREE from 'three';
import {
  COLOURS,
  crowd,
  ease,
  flat,
  INK,
  lump,
  MINE,
  mix,
  type Now,
  OTHERS,
  type Put,
  type Shape,
  type Thing,
} from '../../shared/index.ts';
import { arrived, PLOT, standing, STAYS, stays } from './plan.ts';

const WIDE = 5.6;
const DEEP = 4.6;
const WALL = 2.7;
const PEAK = 2.2;
const EAVE = 0.55;

const PLACES = {
  wide: {
    hut: { x: -11.4, z: -9.6, turn: 6 },
    man: { x: 13.2, z: 3.4, turn: -34 },
  },
  tall: {
    hut: { x: -2, z: -14, turn: -4 },
    man: { x: 5.4, z: 6.4, turn: -34 },
  },
} as const;

const gable = () =>
  new THREE.ExtrudeGeometry(
    new THREE.Shape([
      new THREE.Vector2(-WIDE / 2, 0),
      new THREE.Vector2(WIDE / 2, 0),
      new THREE.Vector2(0, PEAK),
    ]),
    { depth: DEEP - 0.1, bevelEnabled: false },
  ).translate(0, WALL - 0.05, -DEEP / 2 + 0.05);

const slope = (thick: number, over: number) => {
  const long = Math.hypot(WIDE / 2, PEAK) + over;
  const lean = Math.atan2(PEAK, WIDE / 2);
  return flat(
    [-1, 1].map((side) =>
      slab([long, thick, DEEP + over * 1.6], {
        corner: 0.16,
        edge: Math.min(0.14, thick * 0.4),
        fine: 0.3,
      })
        .translate((side * long) / 2, 0, 0)
        .rotateZ(-side * lean)
        .translate(0, WALL + PEAK - 0.02, 0),
    ),
  );
};

const box = (
  size: readonly [number, number, number],
  [x, y, z]: readonly [number, number, number],
) => slab(size, { corner: 0.08, edge: 0.05, fine: 0.2 }).translate(x, y, z);

const buildHut = (put: Put, now: Now, shape: Shape) => {
  const at = PLACES[shape].hut;
  const seen = (t: number) => arrived(now, 0.1) * stays(t);
  put(
    'workshop',
    custom({
      size: [WIDE, WALL + PEAK, DEEP],
      build: ({ solid }) => {
        const object = new THREE.Group();
        const front = DEEP / 2;
        const lit = () => mix(0.1, 0.95, ease(now.night, 0.35, 0.9));
        object.add(
          solid(flat([box([WIDE, WALL, DEEP], [0, 0, 0]), gable()]), {
            colour: OTHERS.strong,
            rough: 1,
          }),
          solid(slope(0.2, EAVE), { colour: MINE.glass, rough: 1 }),
          solid(slope(0.42, EAVE - 0.1).translate(0, 0.2, 0), {
            colour: COLOURS.snow,
            rough: 1,
          }),
          solid(box([1.25, 1.9, 0.16], [-1.2, 0, front]), {
            colour: MINE.strong,
            rough: 1,
          }),
          solid(
            flat([
              box([1.7, 1.25, 0.14], [1.15, 0.85, front]),
              box([0.16, 1.25, 1.7], [WIDE / 2, 0.85, 0]),
            ]),
            { colour: MINE.glass, rough: 1 },
          ),
          solid(
            flat([
              box([0.64, 0.95, 0.1], [0.77, 1, front + 0.06]),
              box([0.64, 0.95, 0.1], [1.53, 1, front + 0.06]),
              box([0.1, 0.95, 0.64], [WIDE / 2 + 0.06, 1, -0.38]),
              box([0.1, 0.95, 0.64], [WIDE / 2 + 0.06, 1, 0.38]),
            ]),
            { colour: MINE.pale, glow: lit, small: true },
          ),
          solid(box([0.85, 2, 0.85], [1.5, WALL + 0.5, -0.9]), {
            colour: MINE.strong,
            rough: 1,
          }),
          solid(box([1.05, 0.28, 1.05], [1.5, WALL + 2.4, -0.9]), {
            colour: COLOURS.snow,
            rough: 1,
          }),
        );
        return { object };
      },
    }),
    (t) => ({ ...at, scale: Math.max(0, seen(t)) }),
  );

  const side = (at.turn * Math.PI) / 180;
  const [cx, cz] = [1.5, -0.9];
  const top = {
    x: at.x + cx * Math.cos(side) + cz * Math.sin(side),
    z: at.z - cx * Math.sin(side) + cz * Math.cos(side),
  };
  const many = 36;
  put(
    'smoke',
    custom({
      size: [1, 1, 1],
      build: (workshop) => {
        const mesh = workshop.many(new THREE.SphereGeometry(1, 10, 7), many, {
          colour: COLOURS.snow,
          rough: 1,
          glow: () => 0.15,
          shades: false,
        });
        const spot = new THREE.Matrix4();
        return {
          object: mesh,
          frame: () => {
            for (let i = 0; i < many; i += 1) {
              const age = (now.clock * 0.085 + i / many) % 1;
              const big =
                mix(0.22, 0.8, age ** 0.8) *
                ease(age, 0, 0.08) *
                (1 - ease(age, 0.55, 1));
              spot
                .makeScale(big, big, big)
                .setPosition(
                  age * age * 3.2 + 0.16 * Math.sin(age * 8 + i * 2.4),
                  age * 6.4,
                  0.16 * Math.cos(age * 7 + i * 1.7),
                );
              mesh.setMatrixAt(i, spot);
            }
            mesh.instanceMatrix.needsUpdate = true;
          },
        };
      },
    }),
    (t) => ({ ...top, y: WALL + 2.7, scale: seen(t) > 0.99 ? 1 : 0 }),
  );
};

const buildSnowman = (put: Put, now: Now, shape: Shape) => {
  put(
    'snowman',
    custom({
      size: [2, 3.6, 2],
      build: ({ solid }) => {
        const object = new THREE.Group();
        const arm = (side: number) =>
          new THREE.CylinderGeometry(0.045, 0.06, 1.3, 8)
            .rotateZ(side * -1.05)
            .translate(side * 1.1, 2.05, 0);
        const hat = [
          new THREE.CylinderGeometry(0.62, 0.62, 0.09, 28).translate(0, 3.5, 0),
          new THREE.CylinderGeometry(0.4, 0.42, 0.62, 28).translate(0, 3.82, 0),
        ];
        object.add(
          solid(
            flat([
              lump(0, 0.8, 0, 1.02, 3),
              lump(0, 2.02, 0, 0.74, 3),
              lump(0, 3.05, 0, 0.54, 3),
            ]),
            { colour: COLOURS.snow, rough: 1 },
          ),
          solid(
            flat([
              new THREE.TorusGeometry(0.44, 0.13, 8, 20)
                .rotateX(Math.PI / 2)
                .translate(0, 2.62, 0),
              box([0.26, 0.85, 0.14], [0.26, 1.78, 0.68]),
              new THREE.ConeGeometry(0.09, 0.5, 12)
                .rotateX(Math.PI / 2)
                .translate(0, 3.04, 0.74),
            ]),
            { colour: MINE.strong, rough: 1 },
          ),
          solid(flat([arm(1), arm(-1), ...hat]), {
            colour: MINE.glass,
            rough: 1,
          }),
          solid(
            flat([
              lump(-0.18, 3.18, 0.49, 0.06),
              lump(0.18, 3.18, 0.49, 0.06),
              lump(0, 2.2, 0.72, 0.07),
              lump(0, 1.92, 0.74, 0.07),
            ]),
            { colour: INK, rough: 1, small: true },
          ),
        );
        return { object };
      },
    }),
    (t) => ({
      ...PLACES[shape].man,
      scale: Math.max(0, arrived(now, 0.45) * stays(t)),
    }),
  );
};

const walk = (put: Put, now: Now, shape: Shape) => {
  const { hut } = PLACES[shape];
  const side = (hut.turn * Math.PI) / 180;
  const door = new THREE.Vector3(
    hut.x - 1.2 * Math.cos(side) + 2.7 * Math.sin(side),
    0,
    hut.z + 1.2 * Math.sin(side) + 2.7 * Math.cos(side),
  );
  const end = new THREE.Vector3(-PLOT.wide / 2 + 1.2, 0, PLOT.deep / 2 + 1.4);
  const path = new THREE.QuadraticBezierCurve3(
    door,
    new THREE.Vector3(
      Math.min(door.x, end.x) - 1.2,
      0,
      mix(door.z, end.z, 0.6),
    ),
    end,
  );
  const many = Math.round(path.getLength() / 0.72);
  const steps = Array.from({ length: many }, (_, i): Thing => {
    const at = path.getPoint((i + 0.5) / many);
    const way = path.getTangent((i + 0.5) / many);
    const foot = i % 2 ? 0.24 : -0.24;
    return {
      x: at.x + way.z * foot,
      z: at.z - way.x * foot,
      turn: Math.atan2(way.x, way.z),
      size: [0.17, 0.025, 0.31],
    };
  });
  put(
    'footprints',
    crowd({
      shape: new THREE.SphereGeometry(1, 10, 3, 0, Math.PI * 2, 0, Math.PI / 2),
      colour: COLOURS.print,
      things: steps,
      grown: standing(now),
      during: STAYS,
      moves: () => now.arrival,
      rough: 1,
      shades: false,
    }),
    () => ({}),
  );
};

export const openWorkshop = (put: Put, now: Now, shape: Shape) => {
  buildHut(put, now, shape);
  buildSnowman(put, now, shape);
  walk(put, now, shape);
};
