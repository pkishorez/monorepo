import { custom, slab } from '@kestack/film-toolkit';
import * as THREE from 'three';
import {
  brick,
  crowd,
  flat,
  INK,
  MINE,
  type Now,
  OTHERS,
  type Put,
} from '../../shared/index.ts';
import { arrived, PLOT, plotted } from './plan.ts';

const HIGH = 1.25;
const SAGS = 0.34;
const HALF = { x: PLOT.wide / 2, z: PLOT.deep / 2 };
const POSTS = [
  [-1, 1],
  [0, 1],
  [1, 1],
  [1, -1],
  [0, -1],
  [-1, -1],
].map(([x = 0, z = 0]) => new THREE.Vector3(x * HALF.x, HIGH, z * HALF.z));

const rope = () =>
  flat(
    POSTS.map((from, i) => {
      const to = POSTS[(i + 1) % POSTS.length]!;
      const low = from.clone().lerp(to, 0.5);
      low.y -= SAGS * 2;
      return new THREE.TubeGeometry(
        new THREE.QuadraticBezierCurve3(from, low, to),
        12,
        0.045,
        5,
      );
    }),
  );
const flags = () =>
  flat(
    POSTS.flatMap((from, i) => {
      const to = POSTS[(i + 1) % POSTS.length]!;
      const many = Math.round(from.distanceTo(to) / 1.4);
      const turn = Math.atan2(-(to.z - from.z), to.x - from.x);
      return Array.from({ length: many - 1 }, (_, k) => {
        const u = (k + 1) / many;
        const at = from.clone().lerp(to, u);
        const flag = new THREE.Shape([
          new THREE.Vector2(-0.24, 0),
          new THREE.Vector2(0.24, 0),
          new THREE.Vector2(0, -0.46),
        ]);
        return new THREE.ExtrudeGeometry(flag, {
          depth: 0.04,
          bevelEnabled: false,
        })
          .rotateY(turn)
          .translate(at.x, HIGH - SAGS * 4 * u * (1 - u), at.z);
      });
    }),
  );

const WAITING = [
  { x: -0.4, y: 0, z: -0.3, size: [4.4, 0.55, 2.2], colour: OTHERS.strong },
  { x: -1.6, y: 0.55, z: -0.3, size: [1.5, 1.1, 1.7], colour: OTHERS.soft },
  { x: 0.1, y: 0.55, z: -0.3, size: [1.5, 1.1, 1.7], colour: MINE.soft },
  { x: -0.8, y: 1.65, z: -0.3, size: [3, 0.6, 1.7], colour: MINE.strong },
  { x: 3.2, y: 0, z: 0.5, size: [1.6, 1.2, 1.6], colour: MINE.soft },
  { x: 5.4, y: 0, z: -0.7, size: [1.5, 1.5, 1.5], colour: MINE.pale },
  { x: 3.25, y: 1.2, z: 0.5, size: [1.1, 0.7, 1.1], colour: MINE.roof },
] as const;

const SIGN = { x: -8.3, z: 5.4, turn: -22 } as const;

export const markPlot = (put: Put, now: Now) => {
  const there = (late: number) => (t: number) =>
    arrived(now, late) * plotted(t);
  const post = there(0.2);
  put(
    'stakes',
    crowd({
      shape: slab([0.24, HIGH + 0.2, 0.24], {
        corner: 0.06,
        edge: 0.04,
        fine: 0.12,
      }),
      colour: OTHERS.strong,
      things: POSTS.map(({ x, z }) => ({ x, z, size: 1 })),
      grown: post,
      moves: () => now.arrival,
      rough: 1,
    }),
    () => ({}),
  );
  put(
    'rope',
    custom({
      size: [PLOT.wide, HIGH, PLOT.deep],
      build: (workshop) => {
        const object = new THREE.Group();
        object.add(
          workshop.solid(rope(), { colour: MINE.pale, rough: 1 }),
          workshop.solid(flags(), { colour: MINE.strong, rough: 1 }),
        );
        return { object };
      },
    }),
    (t) => ({ y: -HIGH * 1.4 * (1 - post(t)), scale: post(t) > 0 ? 1 : 0 }),
  );
  WAITING.forEach(({ x, y, z, size, colour }, i) => {
    const seen = there(0.25 + i * 0.045);
    put(
      `waiting ${i}`,
      custom({
        size,
        colour,
        build: (workshop) => ({
          object: workshop.solid(
            slab(size, { corner: 0.2, edge: 0.1, fine: 0.3 }),
            {
              colour,
              rough: 1,
            },
          ),
        }),
      }),
      (t) => ({
        x,
        z,
        y: y * seen(t),
        turn: i > 3 ? 14 - i * 9 : 0,
        scale: Math.max(0, seen(t)),
      }),
    );
  });
  const sign = there(0.4);
  put(
    'sign post',
    custom({
      size: [0.3, 2.2, 0.3],
      build: (workshop) => ({
        object: workshop.solid(
          slab([0.3, 2.2, 0.3], { corner: 0.08, edge: 0.05, fine: 0.15 }),
          { colour: OTHERS.strong, rough: 1 },
        ),
      }),
    }),
    (t) => ({ ...SIGN, z: SIGN.z - 0.2, scale: Math.max(0, sign(t)) }),
  );
  put(
    'sign',
    brick({
      size: [4.6, 1.45, 0.3],
      colour: MINE.pale,
      ink: INK,
      corner: 0.22,
      edge: 0.08,
      label: { text: 'kestack', tall: 0.66 },
    }),
    (t) => ({ ...SIGN, y: 1.35 * sign(t), scale: Math.max(0, sign(t)) }),
  );
};
