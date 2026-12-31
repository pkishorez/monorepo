import * as THREE from 'three';
import {
  COLOURS,
  crowd,
  dice,
  flat,
  type Now,
  type Put,
  type Thing,
  TOWN,
} from '../../shared/index.ts';
import { standing, STAYS } from './plan.ts';

const TIERS = [0, 1, 2, 3].map((i) => ({
  wide: 1.05 - i * 0.2,
  tall: 1.2 - i * 0.08,
  y: 0.45 + i * 0.62,
}));
const CAPPED = 0.62;
const LIFT = 0.09;

const needles = () =>
  flat([
    ...TIERS.map(({ wide, tall, y }) =>
      new THREE.ConeGeometry(wide, tall, 12, 1, true).translate(
        0,
        y + tall / 2,
        0,
      ),
    ),
    new THREE.CylinderGeometry(0.16, 0.2, 0.6, 8).translate(0, 0.3, 0),
  ]);
const caps = () =>
  flat(
    TIERS.map(({ wide, tall, y }) =>
      new THREE.ConeGeometry(
        wide * CAPPED + LIFT,
        tall * CAPPED + LIFT,
        12,
        1,
        true,
      ).translate(0, y + tall * (1 - CAPPED / 2) + LIFT, 0),
    ),
  );
const mound = (fine: number) =>
  new THREE.SphereGeometry(
    1,
    16 * fine,
    5 * fine,
    0,
    Math.PI * 2,
    0,
    Math.PI / 2,
  );

const FRONT = { from: -52, to: 48 } as const;
const isInTheWay = (x: number, z: number) => {
  const way = (Math.atan2(x, z) * 180) / Math.PI;
  return way > FRONT.from && way < FRONT.to;
};

export const growWoods = (put: Put, now: Now) => {
  const roll = dice(23);
  const grown = standing(now);
  const pines = Array.from({ length: 420 }, (): Thing => {
    const way = roll() * Math.PI * 2;
    const out = 21 + 62 * roll() ** 0.8;
    return {
      x: Math.sin(way) * out,
      z: Math.cos(way) * out,
      turn: roll() * 6,
      size: (1.15 + roll() * 1.05) * (1 + out / 200),
      colour: TOWN.wood[Math.floor(roll() * TOWN.wood.length)]!,
    };
  })
    .filter(({ x, z }) => !isInTheWay(x, z))
    .filter(({ x, z }) => Math.sin(x * 0.16) + Math.cos(z * 0.13 + 1) > -0.5);
  const near = (tree: Thing) => Math.hypot(tree.x, tree.z) < 44;
  const sway = ({ x, z }: Thing) =>
    Math.sin(now.clock * 0.9 + x * 0.3 + z * 0.2) * 0.012;
  for (const [name, shape, colour] of [
    ['wood', needles(), undefined],
    ['snow on the wood', caps(), COLOURS.snow],
  ] as const)
    for (const isNear of [true, false])
      put(
        `${name} ${isNear ? 'near' : 'far'}`,
        crowd({
          shape,
          ...(colour ? { colour } : {}),
          things: pines.filter((tree) => near(tree) === isNear),
          grown,
          during: STAYS,
          sway: isNear ? sway : undefined,
          moves: () => now.arrival,
          rough: 1,
          shades: isNear && !colour,
        }),
        () => ({}),
      );

  put(
    'hills',
    crowd({
      shape: mound(1.75),
      colour: COLOURS.drift,
      things: Array.from({ length: 26 }, (_, i) => {
        const way = ((i + roll() * 0.7) / 26) * Math.PI * 2;
        const out = 104 + roll() * 46;
        return {
          x: Math.sin(way) * out,
          z: Math.cos(way) * out,
          turn: roll() * 3,
          size: [26 + roll() * 20, 4 + roll() * 6, 24 + roll() * 12] as const,
        };
      }).filter(({ x, z }) => !isInTheWay(x, z)),
      grown,
      during: STAYS,
      moves: () => now.arrival,
      rough: 1,
      shades: false,
    }),
    () => ({ y: -0.6 }),
  );
  put(
    'drifts',
    crowd({
      shape: mound(1.25),
      colour: COLOURS.drift,
      things: Array.from({ length: 46 }, () => {
        const way = roll() * Math.PI * 2;
        const out = 13.5 + roll() * 26;
        const wide = 1.6 + roll() * 3.4;
        return {
          x: Math.sin(way) * out,
          z: Math.cos(way) * out,
          turn: roll() * 3,
          size: [wide, 0.3 + wide * 0.12, wide * 0.7] as const,
        };
      }),
      grown,
      during: STAYS,
      moves: () => now.arrival,
      rough: 1,
      shades: false,
    }),
    () => ({ y: -0.12 }),
  );
};
