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
  screen,
  setUp,
  type Shape,
  type Size,
  type Story,
  tallOf,
  type Title,
  titles,
  WORD,
} from '../shared/index.ts';
import { openHeavens } from './heavens.ts';
import { lightStreets } from './lamps.ts';
import { BEGINS, growWorld, LAND } from './world.ts';

export const DOTS = {
  wide: { across: 0.8, y: 3.7 },
  tall: { across: 1.7, y: 3.7 },
} as const;

const FLOOR = 1.05;
const GIANT = 1.75;
const TOOL = 1.75;
const KABUKI = 1.3;
const HALL = 3;
const WIDE = 3.75;
const EACH = 4;
const LONG = WIDE + 3 * EACH;
const DEEP = 5.6;
const KABUKI_AT = FLOOR + GIANT + TOOL;
const HALL_AT = KABUKI_AT + KABUKI;
const ROOF_AT = HALL_AT + HALL;
const ROOF = 2.1;

const PARTS = [
  { x: -1.5 * EACH, tool: 'RPC', giant: undefined, platform: 'Web' },
  { x: -EACH / 2, tool: 'STD', giant: 'DynamoDB', platform: 'Mobile' },
  { x: EACH / 2, tool: 'Auth', giant: 'Better Auth', platform: 'Desktop' },
  { x: 1.5 * EACH, tool: 'Replica', giant: 'TanStack DB', platform: 'CLI' },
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
  return [mix(15.4, LONG + 1.7, u), FLOOR, mix(2.6, 7.8, u)];
};

const scanAt = (t: number) => mix(FLOOR, ROOF_AT, ease(t, 5.4, 6.05));
const scanned = (y: number) => (t: number) =>
  t > 5.4 && t < 6.1
    ? 0.5 * Math.exp(-(((scanAt(t) - y) / 0.9) ** 2)) * ease(t, 5.4, 5.5)
    : 0;

const words = (put: Put, now: Now, shape: Shape) => {
  const opening = { text: 'FACTORY', wide: 12.6, y: FLOOR };
  const title = (
    text: string,
    y: number,
    more: { readonly wide?: number; readonly x?: number } = {},
  ): Title => ({
    colour: WORD.day,
    atNight: WORD.night,
    lines: [{ text, wide: 11.4, most: 2.15, y: y + 0.35, z: -1.4, ...more }],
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
          colour: WORD.day,
          atNight: WORD.night,
          lines: [
            opening,
            {
              text: 'MY SOFTWARE',
              wide: 12.6,
              y: FLOOR + tallOf(opening) + 0.5,
            },
          ],
        },
        title('EFFECT', FLOOR),
        title('GIANTS', FLOOR + GIANT, { wide: 9.4, x: EACH / 2 }),
        title('TOOLKITS', KABUKI_AT),
        title('KABUKI', HALL_AT),
        title('PLATFORMS', ROOF_AT),
        title('DEVTOOLS', ROOF_AT),
        {
          colour: '#ffffff',
          atNight: '#ffffff',
          lines: [
            {
              text: 'kestack',
              wide: 7.6,
              most: 1.4,
              deep: 0.3,
              x: 0.55,
              y: ROOF_AT + 0.38,
              z: DEEP / 2 + 0.46,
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
      ink: INK,
      glow: scanned(FLOOR / 2),
      label: {
        text: 'Effect',
        tall: 0.4,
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
          ink: INK,
          glow: scanned(FLOOR + GIANT / 2),
          label: { text: giant, tall: 0.32 },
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
        ink: INK,
        glow: scanned(KABUKI_AT - TOOL / 2),
        label: {
          text: tool,
          tall: 0.44,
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
        size: [WIDE, HALL, DEEP],
        colour: MINE.pale,
        ink: INK,
        glow: scanned(HALL_AT + HALL / 2),
        label: {
          text: platform,
          tall: 0.42,
          middle: HALL - 0.62,
        },
      }),
      landing,
    );
    for (const side of [1, -1])
      put(
        `${platform} screen ${side}`,
        screen({
          of: platform,
          colour: MINE.glass,
          mark: MINE.pale,
          glow: () => mix(0.05, 0.3, now.night),
        }),
        (t) => {
          const at = landing(t);
          return {
            ...at,
            y: at.y + 0.38,
            z: side * (DEEP / 2),
            turn: side > 0 ? 0 : 180,
            scale: side > 0 || t > 7 ? at.scale : 0,
          };
        },
      );
  });
  put(
    'Kabuki',
    brick({
      size: [LONG + 0.6, KABUKI, DEEP + 0.4],
      colour: MINE.strong,
      ink: INK,
      glow: scanned(KABUKI_AT + KABUKI / 2),
      label: {
        text: 'Kabuki',
        tall: 0.46,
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
      size: [LONG + 1.3, 0.3, 6.8],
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
        box(LONG / 2 + 0.65, 3.35, outer);
        outer.holes.push(box(LONG / 2 + 0.35, 3.05, new THREE.Path()));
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
    'roof',
    custom({
      size: [LONG + 0.9, ROOF, DEEP + 0.7],
      build: (workshop) => ({
        object: workshop.solid(
          slab([LONG + 0.9, ROOF, DEEP + 0.7], { corner: 0.5, edge: 0.24 }),
          { colour: MINE.roof, rough: 1 },
        ),
      }),
    }),
    (t) => {
      const come = slide(t, 6.28, -1);
      return { ...come, y: ROOF_AT + come.y };
    },
  );
  put(
    'roof teeth',
    sawtooth({
      wide: LONG - 0.6,
      deep: 4.4,
      tall: 1.7,
      colour: MINE.roof,
      teeth: 4,
      glass: MINE.glass,
      glow: () => 0.4,
    }),
    (t) => {
      const come = slide(t, 6.28, -1);
      return { ...come, y: ROOF_AT + ROOF - 0.05 + come.y, turn: 180 };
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
          { at: 1, y: 2.4, turn, tilt: 13, wide: 26, tall: 20.4, lens },
          { at: 2, y: 2.9, turn, tilt: 13, wide: 27, tall: 20.4, lens },
          { at: 3, y: 3.5, turn, tilt: 13, wide: 28, tall: 20.4, lens },
          { at: 4, y: 4.1, turn, tilt: 13, wide: 29, tall: 20.6, lens },
          { at: 5, y: 5.4, turn, tilt: 13, wide: 31.5, tall: 20.8, lens },
          { at: 6, y: 5.4, turn, tilt: 13, wide: 32, tall: 20.8, lens },
          { at: 7, y: 5.9, turn, tilt: 12.5, wide: 33, tall: 21, lens },
          { at: 8, y: 7.4, turn, tilt: 9.5, wide: 55, tall: 43, lens },
          { at: 9, y: 17, turn, tilt: 9, wide: 60, tall: 46, lens },
        ]);
      },
      { shape },
    ),
};
