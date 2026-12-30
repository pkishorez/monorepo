import { custom, film, slab } from '@kestack/film-toolkit';
import * as THREE from 'three';
import {
  brick,
  ease,
  INK,
  lightAt,
  MINE,
  mix,
  OTHERS,
  pop,
  type Now,
  type Put,
  sawtooth,
  setUp,
  type Shape,
  type Size,
  type Story,
  tallOf,
  type Title,
  titles,
  windows,
} from '../shared/index.ts';
import { openHeavens } from './heavens.ts';
import { lightStreets } from './lamps.ts';
import { BEGINS, growWorld, LAND } from './world.ts';

export const DOTS = {
  wide: { across: 0.8, y: 3.7 },
  tall: { across: 1.7, y: 3.7 },
} as const;

const FLOOR = 0.9;
const GIANT = 1.5;
const TOOL = 1.5;
const KABUKI = 1.1;
const HALL = 2.7;
const WIDE = 3.45;
const DEEP = 5.6;
const KABUKI_AT = FLOOR + GIANT + TOOL;
const HALL_AT = KABUKI_AT + KABUKI;
const ROOF_AT = HALL_AT + HALL;

const PARTS = [
  { x: -5.4, tool: 'RPC', giant: undefined, platform: 'Web' },
  { x: -1.8, tool: 'STD', giant: 'DynamoDB', platform: 'Mobile' },
  { x: 1.8, tool: 'Auth', giant: 'Better Auth', platform: 'Desktop' },
  { x: 5.4, tool: 'Replica', giant: 'TanStack DB', platform: 'CLI' },
] as const;

const slide = (t: number, from: number, side: number) => {
  const u = ease(t, from, from + 0.38);
  return {
    x: side * 26 * (1 - u),
    y: 0.3 * (1 - ease(t, from + 0.3, from + 0.42)),
    scale: t > from ? 1 : 0,
  };
};

const base = (t: number): Size => {
  const u = ease(t, 0.3, 0.66);
  return [mix(15.4, 16.4, u), FLOOR, mix(2.6, 7.6, u)];
};

const scanAt = (t: number) => mix(FLOOR, ROOF_AT, ease(t, 5.4, 6.05));
const scanned = (y: number) => (t: number) =>
  t > 5.4 && t < 6.1
    ? 0.5 * Math.exp(-(((scanAt(t) - y) / 0.9) ** 2)) * ease(t, 5.4, 5.5)
    : 0;

const words = (put: Put, now: Now, shape: Shape) => {
  const opening = { text: 'FACTORY', wide: 13.6, y: FLOOR };
  const title = (
    text: string,
    maker: typeof MINE | typeof OTHERS,
    y: number,
    more: { readonly wide?: number; readonly x?: number } = {},
  ): Title => ({
    colour: maker.word,
    atNight: maker.wordAtNight,
    lines: [{ text, wide: 13.4, most: 2.7, y, ...more }],
  });
  const lift = (t: number) => {
    const step = t % 1;
    const high = t > 6 ? 2.5 : t < 1 || t > 5 ? 0.4 : 1;
    return t < 7
      ? high * ease(step, 0.1, 0.34) * (1 - ease(step, 0.74, 0.92))
      : 0;
  };
  put(
    'title',
    titles(
      now,
      DOTS[shape],
      [
        {
          colour: MINE.word,
          atNight: MINE.wordAtNight,
          lines: [
            opening,
            {
              text: 'MY SOFTWARE',
              wide: 13.6,
              y: FLOOR + tallOf(opening) + 0.42,
            },
          ],
        },
        title('EFFECT', OTHERS, FLOOR),
        title('GIANTS', OTHERS, FLOOR + GIANT, { wide: 10, x: 1.8 }),
        title('TOOLKITS', MINE, KABUKI_AT),
        title('KABUKI', MINE, HALL_AT),
        title('PLATFORMS', MINE, ROOF_AT),
        title('DEVTOOLS', MINE, ROOF_AT),
        {
          colour: INK,
          atNight: MINE.pale,
          lines: [
            {
              text: 'kestack',
              wide: 9,
              most: 1.7,
              deep: 0.5,
              y: ROOF_AT + 0.26,
              z: 2.15,
            },
          ],
        },
      ],
      (t) => 0.15 * now.night * ease(t, 6.8, 7),
    ),
    (t) => ({ y: lift(t) }),
  );
};

const factory = (put: Put, now: Now) => {
  put(
    'Effect',
    brick({
      size: [15.4, FLOOR, 2.6],
      sizeAt: base,
      colour: OTHERS.strong,
      glow: scanned(FLOOR / 2),
      label: {
        text: 'Effect',
        tall: 0.42,
        seen: (t) => pop(t, 1.15, 1.4),
      },
    }),
    () => ({}),
  );
  const arrive = (t: number, from: number, i: number) => {
    const { x = 0 } = PARTS[i] ?? {};
    const isOuter = i === 0 || i === PARTS.length - 1;
    const come = slide(t, from + (isOuter ? 0.05 : 0), Math.sign(x));
    return { ...come, x: x + come.x };
  };
  PARTS.forEach(({ tool, giant, platform }, i) => {
    if (giant)
      put(
        giant,
        brick({
          size: [WIDE, GIANT, DEEP],
          colour: OTHERS.soft,
          glow: scanned(FLOOR + GIANT / 2),
          label: { text: giant, tall: 0.31 },
        }),
        (t) => {
          const come = arrive(t, 1.26, i);
          return { ...come, y: FLOOR + come.y };
        },
      );
    const tall = giant ? TOOL : TOOL + GIANT;
    put(
      tool,
      brick({
        size: [WIDE, tall, DEEP],
        colour: MINE.soft,
        glow: scanned(KABUKI_AT - TOOL / 2),
        label: {
          text: tool,
          tall: 0.52,
          middle: tall - TOOL / 2,
        },
      }),
      (t) => {
        const come = arrive(t, 2.26, i);
        return { ...come, y: FLOOR + (giant ? GIANT : 0) + come.y };
      },
    );
    const landing = (t: number) => {
      const come = arrive(t, 4.26, i);
      return { ...come, y: HALL_AT + come.y };
    };
    put(
      platform,
      brick({
        size: [3.5, HALL, DEEP],
        colour: MINE.pale,
        glow: scanned(HALL_AT + HALL / 2),
        label: {
          text: platform,
          tall: 0.48,
          middle: HALL - 0.68,
        },
      }),
      landing,
    );
    put(
      `${platform} windows`,
      windows({
        columns: 3,
        gap: [0.95, 1],
        pane: [0.72, 0.92],
        colour: MINE.glass,
        glow: (t) => 0.2 + mix(0.05, 0.25, now.night) * ease(t, 6.5, 6.9),
      }),
      (t) => {
        const at = landing(t);
        return { ...at, y: at.y + 0.42, z: DEEP / 2 + 0.03 };
      },
    );
    put(
      `${platform} back`,
      windows({
        columns: 3,
        rows: 2,
        gap: [0.95, 1.15],
        pane: [0.72, 0.92],
        colour: MINE.glass,
        glow: () => mix(0.05, 0.25, now.night),
      }),
      (t) => ({
        ...landing(t),
        y: HALL_AT + 0.3,
        z: -DEEP / 2 - 0.03,
        scale: t > 7 ? 1 : 0,
      }),
    );
  });
  put(
    'Kabuki',
    brick({
      size: [14.8, KABUKI, DEEP + 0.4],
      colour: MINE.strong,
      glow: scanned(KABUKI_AT + KABUKI / 2),
      label: {
        text: 'Kabuki',
        tall: 0.52,
        seen: (t) => pop(t, 4.12, 4.38),
      },
    }),
    (t) => {
      const come = slide(t, 3.28, 1);
      return { ...come, y: KABUKI_AT + come.y };
    },
  );
  put(
    'scan',
    custom({
      size: [15.6, 0.3, 6.8],
      build: (workshop) => {
        const outer = new THREE.Shape();
        const box = (w: number, d: number, path: THREE.Path) => {
          path.moveTo(-w, -d);
          path.lineTo(w, -d);
          path.lineTo(w, d);
          path.lineTo(-w, d);
          path.closePath();
          return path;
        };
        box(7.75, 3.35, outer);
        outer.holes.push(box(7.45, 3.05, new THREE.Path()));
        const object = new THREE.Group();
        object.add(
          workshop.solid(
            new THREE.ExtrudeGeometry(outer, {
              depth: 0.22,
              bevelSize: 0.03,
              bevelThickness: 0.03,
              bevelSegments: 3,
            }).rotateX(-Math.PI / 2),
            {
              colour: MINE.strong,
              glow: (t) => 0.9 * ease(t, 5.3, 5.45) * (1 - ease(t, 6.1, 6.5)),
            },
          ),
        );
        return { object };
      },
    }),
    (t) => ({
      y: scanAt(t) - 0.12,
      scale: ease(t, 5.12, 5.42) * (1 - ease(t, 6.04, 6.24)),
    }),
  );
  put(
    'roof deck',
    custom({
      size: [15.2, 0.26, 6.6],
      build: (workshop) => ({
        object: workshop.solid(slab([15.2, 0.26, 6.6], { corner: 0.4 }), {
          colour: MINE.strong,
          rough: 1,
        }),
      }),
    }),
    (t) => {
      const come = slide(t, 6.28, -1);
      return { ...come, y: ROOF_AT + come.y };
    },
  );
  put(
    'roof',
    sawtooth({
      wide: 14.6,
      deep: 4.2,
      tall: 1.9,
      colour: MINE.strong,
      teeth: 4,
      glass: MINE.skylight,
      glow: () => 0,
    }),
    (t) => {
      const come = slide(t, 6.28, -1);
      return { ...come, z: -0.7, y: ROOF_AT + 0.2 + come.y, turn: 180 };
    },
  );
};

export const rise: Story = {
  light: (t, night) => lightAt(night, ease(t, BEGINS - 0.05, BEGINS + 0.6)),
  film: (now, shape) =>
    film(
      'Rise',
      (screen) => {
        const { put, look } = setUp(screen, shape);
        const raised: Put = (name, block, pose) => {
          put(name, block, (t) => {
            const at = pose(t);
            return {
              ...at,
              y: (at.y ?? 0) + LAND * 0.9 * ease(t, BEGINS, BEGINS + 0.45),
            };
          });
        };
        openHeavens(put, now, shape);
        words(raised, now, shape);
        factory(raised, now);
        growWorld(put, now, shape);
        lightStreets(put, now, shape);
        const [turn, lens] = [22, 24];
        look([
          { at: 0, y: 2.4, turn, tilt: 13, wide: 23, tall: 17, lens },
          { at: 1, y: 2.4, turn, tilt: 13, wide: 25, tall: 18, lens },
          { at: 2, y: 2.9, turn, tilt: 13, wide: 26, tall: 18.2, lens },
          { at: 3, y: 3.5, turn, tilt: 13, wide: 27, tall: 18.4, lens },
          { at: 4, y: 4, turn, tilt: 13, wide: 28, tall: 18.6, lens },
          { at: 5, y: 5, turn, tilt: 13, wide: 30.5, tall: 19, lens },
          { at: 6, y: 5, turn, tilt: 13, wide: 31, tall: 19.2, lens },
          { at: 7, y: 5.2, turn, tilt: 12.5, wide: 32, tall: 19.6, lens },
          { at: 8, y: 7.4, turn, tilt: 9.5, wide: 55, tall: 43, lens },
          { at: 9, y: 17, turn, tilt: 9, wide: 60, tall: 46, lens },
        ]);
      },
      { shape },
    ),
};
