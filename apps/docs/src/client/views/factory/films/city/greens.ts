import * as THREE from 'three';
import {
  COLOURS,
  crowd,
  flat,
  lump,
  type Now,
  type Put,
  type Thing,
} from '../../shared/index.ts';
import { type City, CLOSE, farOf, grown, LAND } from './plan.ts';

const GREENS = [
  COLOURS.frost,
  '#b4c9c6',
  '#c9d8d7',
  '#a8c0bd',
  '#dde7e8',
] as const;
const PINES = [COLOURS.frost, '#8aa8a4', '#b4c9c6'] as const;
const YARD = 9.8;

const crown = (fine: number) =>
  flat([
    lump(0, 1.5, 0, 0.95, fine),
    lump(0.55, 1.15, 0.25, 0.65, fine),
    lump(-0.55, 1.2, -0.1, 0.7, fine),
    new THREE.CylinderGeometry(0.11, 0.17, 1, 6).translate(0, 0.5, 0),
  ]);

const pine = () =>
  flat(
    [0, 1, 2].map((i) =>
      new THREE.ConeGeometry(0.85 - i * 0.2, 1.15, 10).translate(
        0,
        0.75 + i * 0.62,
        0,
      ),
    ),
  );

export const plantGreens = (
  put: Put,
  { greens, blocks, roll, pick }: City,
  now: Now,
) => {
  const near = (x: number, z: number, spread: number) => ({
    x: x + (roll() - 0.5) * spread,
    z: z + (roll() - 0.5) * spread,
    turn: roll() * 6,
  });
  const trees: Thing[] = [];
  const pines: Thing[] = [];
  for (const { x, z } of greens) {
    const isWood = roll() < 0.3;
    for (const [i, j] of [
      [-1, -1],
      [1, -0.7],
      [-0.6, 1],
      [1.1, 1.1],
    ] as const) {
      if (roll() < 0.22) continue;
      const spot = near(x + i * 1.9, z + j * 1.9, 1.2);
      if (isWood)
        pines.push({ ...spot, size: 1.1 + roll() * 0.7, colour: pick(PINES) });
      else
        trees.push({
          ...spot,
          size: 1 + roll() * 0.6,
          colour: pick(GREENS),
        });
    }
  }
  for (const side of [-1, 1])
    for (const z of [-YARD, YARD, YARD - 3.4])
      trees.push({
        ...near(side * YARD, z, 0.8),
        size: 1.1 + roll() * 0.3,
        colour: pick(GREENS),
      });

  const sway = ({ x, z }: Thing) => Math.sin(now.clock * 1.1 + x + z) * 0.025;
  const plant = (
    name: string,
    more: Omit<Parameters<typeof crowd>[0], 'grown'>,
  ) => {
    put(name, crowd({ grown, ...more }), () => ({ y: LAND }));
  };
  plant('trees', {
    shape: crown(2),
    things: trees.filter((tree) => farOf(tree) < CLOSE),
    sway,
  });
  plant('far trees', {
    shape: crown(1),
    things: trees.filter((tree) => farOf(tree) >= CLOSE),
  });
  plant('pines', { shape: pine(), things: pines });
  plant('hedges', {
    shape: lump(0, 0.3, 0, 0.55, 1),
    things: blocks
      .filter((block) => farOf(block) < CLOSE * 1.8)
      .flatMap((block) =>
        Array.from({ length: 10 }, () => {
          const along = (roll() - 0.5) * 20;
          const out = (roll() < 0.5 ? -1 : 1) * 10.9;
          const [x, z] = roll() < 0.5 ? [along, out] : [out, along];
          return {
            x: block.x + x,
            z: block.z + z,
            size: 0.7 + roll() * 0.6,
            colour: pick(GREENS),
          };
        }),
      ),
  });
};
