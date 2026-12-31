import type { Hex } from '@kestack/film-toolkit';
import {
  dice,
  ease,
  MINE,
  pop,
  SPRING,
  TOWN,
  type Thing,
} from '../../shared/index.ts';
import { HOMES } from '../../town.ts';

export const BEGINS = 7.12;
export const LAND = 0.3;
export const PITCH = 30;
export const PLATE = 24;
export const REACH = 140;
export const CLOSE = 62;

const LOT = 8;
const PARK = 0.16;
const GREEN = 0.14;
const TALLEST = 13;

export interface Spot {
  readonly x: number;
  readonly z: number;
}
export interface Building extends Spot {
  readonly name?: string;
  readonly kind: 'house' | 'block';
  readonly wide: number;
  readonly deep: number;
  readonly tall: number;
  readonly turn: number;
  readonly wall: Hex;
  readonly roof: Hex;
  readonly bright: Hex;
  readonly lit: Hex;
}

const ROOFS = TOWN.roofs.map((roof, i) => ({
  roof,
  bright: SPRING.roofs[i] ?? roof,
}));
const LIT = ['#ffffff', '#ffffff', '#c7c2be', '#9f9996'] as const;

export const farOf = ({ x, z }: Spot) => Math.hypot(x, z);

export const grownAt = (t: number, away: number) => {
  const from = BEGINS + 0.05 + (away / REACH) ** 0.8 * 0.72;
  return t <= from ? 0 : pop(t, from, from + 0.24, 1.3);
};
export const SPRINGS = [BEGINS + 0.42, BEGINS + 1.15] as const;
export const bloom = {
  during: SPRINGS,
  at: (t: number, thing: Thing) => {
    const from = SPRINGS[0] + (farOf(thing) / REACH) ** 0.8 * 0.45;
    return ease(t, from, from + 0.28);
  },
};
export const GROWING = [BEGINS, BEGINS + 1.05] as const;
export const grown = (t: number, thing: Thing) => grownAt(t, farOf(thing));

const isHome = ({ x, z }: Spot) =>
  HOMES.some((home) => home.x === x && home.z === z);

export const planCity = () => {
  const roll = dice(11);
  const pick = <Value>(from: readonly Value[]) =>
    from[Math.floor(roll() * from.length)] as Value;
  const many = Math.ceil(REACH / PITCH);
  const lines = Array.from({ length: many * 2 + 1 }, (_, i) => i - many);
  const blocks = lines
    .flatMap((i) => lines.map((j) => ({ x: i * PITCH, z: j * PITCH })))
    .filter((block) => farOf(block) < REACH);

  const lots = blocks
    .filter((block) => farOf(block) > 0)
    .flatMap((block) => {
      const isPark = roll() < PARK;
      return [-1, 0, 1].flatMap((i) =>
        [-1, 0, 1].map((j) => ({
          x: block.x + i * LOT,
          z: block.z + j * LOT,
          turn: j === 0 ? (i * Math.PI) / 2 : j < 0 ? Math.PI : 0,
          isGreen: isPark || (i === 0 && j === 0) || roll() < GREEN,
        })),
      );
    });

  const greens = lots.filter((lot) => lot.isGreen && !isHome(lot));
  const buildings = lots
    .filter((lot) => !lot.isGreen && !isHome(lot))
    .map(({ x, z, turn }): Building => {
      const most = Math.min(
        TALLEST,
        3.9 + Math.max(0, farOf({ x, z }) - 42) * 0.14,
      );
      const tall = 3 + roll() ** 1.6 * Math.max(0.8, most - 3);
      const kind = tall < 5.4 && roll() < 0.75 ? 'house' : 'block';
      const [wide, deep] =
        kind === 'house' ? [4.6, 4] : [4.4 + roll() * 1.8, 4.4 + roll() * 1.8];
      return {
        x,
        z,
        turn,
        kind,
        wide,
        deep,
        tall,
        wall: pick(TOWN.walls),
        ...pick(ROOFS),
        lit: pick(LIT),
      };
    });
  const homes = HOMES.map(({ name, x, z, tall }): Building => ({
    name,
    x,
    z,
    tall,
    turn: 0,
    kind: 'house',
    wide: 4.8,
    deep: 4.2,
    wall: MINE.pale,
    roof: MINE.strong,
    bright: MINE.strong,
    lit: '#ffffff',
  }));
  return { roll, pick, blocks, greens, buildings: [...homes, ...buildings] };
};

export type City = ReturnType<typeof planCity>;
