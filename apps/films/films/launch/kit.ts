import {
  type Colour,
  film,
  type Hex,
  slab,
  type Studio,
} from '@kestack/film-toolkit';
import type * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { model } from '../stories/kit.ts';

export { model };
export type Shop = Parameters<Parameters<typeof model>[1]>[0];
type Paint = Colour | Hex;
type Three = readonly [number, number, number];

export const clamp = (u: number) => Math.min(1, Math.max(0, u));
export const smooth = (u: number) => clamp(u) ** 2 * (3 - 2 * clamp(u));
export const settling = (u: number) => 1 - (1 - clamp(u)) ** 3;
/** From 0 to 1 while `t` goes from `start` on, for `lasts` seconds. */
export const during = (t: number, start: number, lasts: number) =>
  smooth((t - start) / lasts);

/** The same row of numbers every time, for things that should look random. */
export const chances = (seed: number) => {
  let n = seed * 99.7 + 0.31;
  return () => {
    n = Math.sin(n * 12.9898 + 4.1) * 43758.5453;
    n -= Math.floor(n);
    return n;
  };
};

/**
 * Collects still shapes and joins all of one colour into one mesh, so a city of
 * hundreds of parts is only a few things to draw. Call `done` once at the end.
 */
export const heap = (shop: Shop, group: THREE.Object3D, rough = 0.6) => {
  const piles = new Map<Paint, THREE.BufferGeometry[]>();
  const put = (
    shape: THREE.BufferGeometry,
    colour: Paint,
    [x, y, z]: Three = [0, 0, 0],
    turn = 0,
  ) => {
    const flat = shape.index ? shape.toNonIndexed() : shape.clone();
    for (const name of Object.keys(flat.attributes))
      if (!['position', 'normal', 'uv'].includes(name))
        flat.deleteAttribute(name);
    flat.rotateY(turn).translate(x, y, z);
    const pile = piles.get(colour);
    if (pile) pile.push(flat);
    else piles.set(colour, [flat]);
  };
  return {
    put,
    /** A box standing on `y`, `[wide, high, deep]`, with softly rounded edges. */
    box: (
      [w, h, d]: Three,
      at: Three,
      colour: Paint,
      {
        corner,
        edge,
        turn = 0,
      }: { corner?: number; edge?: number; turn?: number } = {},
    ) => {
      const least = Math.min(w, h, d);
      const round = Math.min(edge ?? 0.05, least * 0.3);
      put(
        slab([w, h, d], {
          corner: Math.max(round, Math.min(corner ?? 0.06, w * 0.45, d * 0.45)),
          edge: round,
        }),
        colour,
        at,
        turn,
      );
    },
    done: () => {
      for (const [colour, shapes] of piles) {
        const one = mergeGeometries(shapes);
        if (one) group.add(shop.solid(one, { colour, rough }));
      }
    },
  };
};

const VOICE = 'Iapetus';

type During = Parameters<Studio['say']>[1];

/** A launch film: one voice, and `tell`, which gives back when a line is said. */
export const launch = (
  title: string,
  write: (
    studio: Omit<Studio, 'say'> & {
      readonly tell: (
        line: string,
        during?: During,
      ) => ReturnType<Studio['say']>;
    },
  ) => void,
  options: Parameters<typeof film>[2] = {},
) =>
  film(
    title,
    (studio) =>
      write({
        ...studio,
        tell: (line, during = () => {}) => studio.say(line, during, VOICE),
      }),
    options,
  );
