import { custom, type Hex } from '@kestack/film-toolkit';
import * as THREE from 'three';
import {
  COLOURS,
  crowd,
  dice,
  ease,
  flat,
  MINE,
  type Now,
  OTHERS,
  type Put,
  span,
  type Thing,
} from '../../shared/index.ts';
import { BEGINS, farOf, grown, grownAt, PITCH, PLATE } from './plan.ts';

const LANE = 1.4;
const PACE = 5;
const FULL = 0.5;
const SLOTS = 8;
const LONG = SLOTS * PITCH;
const MARKED = 95;
const PAINTS = [
  '#ffffff',
  '#ffffff',
  COLOURS.softIce,
  COLOURS.ice,
  COLOURS.steel,
  OTHERS.soft,
  MINE.strong,
] as const satisfies readonly Hex[];

const ROADS = Array.from(
  { length: SLOTS },
  (_, i) => (i - SLOTS / 2 + 0.5) * PITCH,
);

const wheels = () =>
  [-0.75, 0.75].flatMap((x) =>
    [-0.52, 0.52].map((z) =>
      new THREE.CylinderGeometry(0.27, 0.27, 0.22, 8)
        .rotateX(Math.PI / 2)
        .translate(x, 0.27, z),
    ),
  );
const block = (
  [w, h, d]: readonly [number, number, number],
  [x, y, z]: readonly [number, number, number],
) => new THREE.BoxGeometry(w, h, d, 1, 1, 1).translate(x, y, z);

const PARTS = {
  body: () =>
    flat([
      block([2.5, 0.52, 1.2], [0, 0.55, 0]),
      block([1.35, 0.16, 1.06], [-0.1, 1.23, 0]),
    ]),
  dark: () => flat([block([1.3, 0.36, 1.02], [-0.1, 0.98, 0]), ...wheels()]),
  lights: () =>
    flat([-0.38, 0.38].map((z) => block([0.06, 0.18, 0.26], [1.26, 0.6, z]))),
};

const planCars = () => {
  const roll = dice(23);
  return [false, true].flatMap((isAcross) =>
    ROADS.flatMap((road) =>
      [1, -1].flatMap((way) =>
        Array.from({ length: SLOTS }, (_, slot) => ({
          isAcross,
          way,
          lane: road + (isAcross ? way : -way) * LANE,
          start: (slot + (isAcross ? 0.5 : 0)) * PITCH + (roll() - 0.5) * 7,
          big: 1 + roll() * 0.18,
          colour: PAINTS[Math.floor(roll() * PAINTS.length)] as Hex,
          isOut: roll() < FULL,
        })).filter(({ isOut }) => isOut),
      ),
    ),
  );
};

const cars = (now: Now) =>
  custom({
    size: [1, 1, 1],
    build: (workshop) => {
      const all = planCars();
      const body = workshop.many(PARTS.body(), all.length, {
        colour: '#ffffff',
        rough: 0.7,
      });
      const dark = workshop.many(PARTS.dark(), all.length, {
        colour: COLOURS.steel,
      });
      const lights = workshop.many(PARTS.lights(), all.length, {
        colour: COLOURS.moonlight,
        small: true,
        glow: () => 1.4 * ease(now.night, 0.4, 0.95),
      });
      all.forEach(({ colour }, i) => {
        body.setColorAt(i, new THREE.Color(colour));
      });
      const parts = [body, dark, lights];
      const object = new THREE.Group();
      object.add(...parts);
      const put = new THREE.Object3D();
      return {
        object,
        frame: (t) => {
          if (t < BEGINS) return;
          all.forEach(({ isAcross, way, lane, start, big }, i) => {
            const along =
              way * (((start + now.clock * PACE) % LONG) - LONG / 2);
            const [x, z] = isAcross ? [along, lane] : [lane, along];
            const ends = 1 - span(Math.abs(along), LONG / 2 - 5, LONG / 2);
            const size = big * ends * grownAt(t, farOf({ x, z }) + 12);
            put.position.set(x, 0, z);
            put.rotation.y = isAcross
              ? way > 0
                ? 0
                : Math.PI
              : (-way * Math.PI) / 2;
            put.scale.setScalar(Math.max(0.0001, size));
            put.updateMatrix();
            for (const part of parts) part.setMatrixAt(i, put.matrix);
          });
          for (const part of parts) part.instanceMatrix.needsUpdate = true;
        },
      };
    },
  });

const marks = (): readonly Thing[] => {
  const steps = Array.from({ length: SLOTS * 5 }, (_, i) => i);
  return [false, true].flatMap((isAcross) =>
    ROADS.flatMap((road) =>
      steps.flatMap((i) => {
        const block = Math.floor(i / 5) - SLOTS / 2;
        const along = (block + 0.5) * PITCH + ((i % 5) - 2) * (PLATE / 5);
        const [x, z] = isAcross
          ? [along - PITCH / 2, road]
          : [road, along - PITCH / 2];
        return farOf({ x, z }) < MARKED
          ? [{ x, z, turn: isAcross ? 0 : Math.PI / 2, size: 1 }]
          : [];
      }),
    ),
  );
};

export const openStreets = (put: Put, now: Now) => {
  put(
    'marks',
    crowd({
      small: true,
      shape: new THREE.PlaneGeometry(1.7, 0.2)
        .rotateX(-Math.PI / 2)
        .translate(0, 0.02, 0),
      colour: '#ffffff',
      glow: () => 0.1,
      grown,
      things: marks().toSorted((a, b) => farOf(a) - farOf(b)),
    }),
    () => ({}),
  );
  put('cars', cars(now), (t) => ({ scale: t > BEGINS ? 1 : 0 }));
};
