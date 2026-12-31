import type { Hex } from '@kestack/film-toolkit';
import * as THREE from 'three';
import {
  dice,
  flat,
  lump,
  type Now,
  type Put,
  SPRING,
  type Thing,
  TOWN,
} from '../../shared/index.ts';
import { bloom, type City, CLOSE, farOf, PLATE } from './plan.ts';
import { spread } from './spread.ts';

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
  const buds = dice(47);
  const budding = (colour: Hex, all: readonly Hex[]) => ({
    colour,
    blooms: all[Math.floor(buds() * all.length)]!,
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
        pines.push({
          ...spot,
          size: 1.1 + roll() * 0.7,
          ...budding(pick(TOWN.pines), SPRING.pines),
        });
      else
        trees.push({
          ...spot,
          size: 1 + roll() * 0.6,
          ...budding(pick(TOWN.trees), SPRING.trees),
        });
    }
  }
  for (const side of [-1, 1])
    for (const z of [-YARD, YARD, YARD - 3.4])
      trees.push({
        ...near(side * YARD, z, 0.8),
        size: 1.1 + roll() * 0.3,
        ...budding(pick(TOWN.trees), SPRING.trees),
      });

  const sway = ({ x, z }: Thing) => Math.sin(now.clock * 1.1 + x + z) * 0.025;
  const plant = spread(put);
  plant('trees', {
    shape: crown(1.5),
    things: trees.filter((tree) => farOf(tree) < CLOSE),
    sway,
    bloom,
  });
  plant('far trees', {
    shape: crown(0.86),
    things: trees.filter((tree) => farOf(tree) >= CLOSE),
    bloom,
  });
  plant('pines', { shape: pine(), things: pines, bloom });
  const petals = dice(31);
  const oneOf = <Value>(all: readonly Value[]) =>
    all[Math.floor(petals() * all.length)]!;
  plant('flowers', {
    shape: new THREE.IcosahedronGeometry(1, 0),
    small: true,
    glow: () => 0.12,
    opens: true,
    things: blocks
      .filter((block) => farOf(block) < CLOSE * 1.5)
      .flatMap((block) =>
        Array.from({ length: 7 }, () => ({
          x: block.x + (petals() - 0.5) * (PLATE - 3),
          z: block.z + (petals() - 0.5) * (PLATE - 3),
        })).flatMap(({ x, z }) => {
          const colour = oneOf(SPRING.flowers);
          return Array.from({ length: 6 }, () => ({
            x: x + (petals() - 0.5) * 2.6,
            y: 0.14,
            z: z + (petals() - 0.5) * 2.6,
            size: 0.15 + petals() * 0.13,
            colour,
          }));
        }),
      ),
  });
  plant('hedges', {
    shape: lump(0, 0.3, 0, 0.55, 1),
    bloom,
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
            ...budding(pick(TOWN.trees), SPRING.trees),
          };
        }),
      ),
  });
};
