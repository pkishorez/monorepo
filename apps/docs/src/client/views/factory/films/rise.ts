import { custom, film, type Hex } from '@kestack/film-toolkit';
import * as THREE from 'three';
import {
  BALL,
  brick,
  DISC,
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
  stretchy,
  type Title,
  titles,
  turnAt,
  WORD,
} from '../shared/index.ts';
import { openHeavens } from './heavens.ts';
import { letItSnow } from './snow.ts';
import { lightStreets } from './lamps.ts';
import { growCity } from './city/city.ts';
import { BEGINS, LAND } from './city/plan.ts';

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
const DEVTOOLS_AT = HALL_AT + HALL;
const DEVTOOLS = 1.4;
const ROOF_AT = DEVTOOLS_AT + DEVTOOLS;
const ROOF = 2.1;
const TEETH = 1.7;
const ROUND = 1.15;

const PARTS = [
  { x: -1.5 * EACH, tool: 'RPC', giant: undefined, platform: 'Web' },
  { x: -EACH / 2, tool: 'STD', giant: 'DynamoDB', platform: 'Mobile' },
  { x: EACH / 2, tool: 'Auth', giant: 'Better Auth', platform: 'Desktop' },
  { x: 1.5 * EACH, tool: 'Replica', giant: 'TanStack DB', platform: 'CLI' },
] as const;

const GROWS = 0.34;
const SEED = 0.2;

const growing = (
  [wide, tall, deep]: Size,
  from: number,
  start: Pick<Size, 0 | 2> = [wide - 0.5, tall, deep - 0.5] as Size,
) => {
  const grown = (t: number) => pop(t, from + 0.04, from + GROWS, 0.7);
  return {
    sizeAt: (t: number): Size => {
      const u = ease(t, from, from + GROWS * 0.8);
      return [
        mix(start[0], wide, u),
        tall * mix(SEED, 1, grown(t)),
        mix(start[2], deep, u),
      ];
    },
    pose: (t: number) => ({
      y: -(tall * SEED + 0.05) * (1 - ease(t, from, from + 0.1)),
      scale: t > from ? 1 : 0,
    }),
    seen: (t: number) => pop(t, from + 0.24, from + 0.46),
  };
};

const SLAB: Size = [LONG + 1.7, FLOOR, 7.8];
const slab = growing(SLAB, 0.06, [2.4, FLOOR, 2.4]);
const slabTop = (t: number) =>
  Math.max(0, slab.pose(t).y + slab.sizeAt(t)[1]) * slab.pose(t).scale;

const scanAt = (t: number) => mix(FLOOR, DEVTOOLS_AT, ease(t, 5.2, 5.5));
const scanned = (y: number) => (t: number) =>
  t > 5.18 && t < 5.6
    ? 0.4 *
      Math.exp(-(((scanAt(t) - y) / 0.9) ** 2)) *
      ease(t, 5.18, 5.24) *
      (1 - ease(t, 5.5, 5.6))
    : 0;

const words = (put: Put, now: Now, shape: Shape) => {
  const title = (
    text: string,
    y: number,
    more: { readonly wide?: number; readonly x?: number } = {},
  ): Title => ({
    colour: WORD.day,
    atNight: WORD.night,
    lines: [{ text, wide: 11.4, most: 2.15, y: y + 0.35, z: -1.4, ...more }],
  });
  put(
    'title',
    titles(
      now,
      DOTS[shape],
      [
        {
          colour: BALL,
          atNight: BALL,
          rests: slabTop,
          lines: [
            {
              text: DISC,
              wide: 1,
              most: ROUND * 2,
              deep: ROUND * 2,
              soft: ROUND,
              y: 0,
            },
          ],
        },
        title('EFFECT', FLOOR),
        title('GIANTS', FLOOR + GIANT, { wide: 9.4, x: EACH / 2 }),
        title('TOOLKITS', KABUKI_AT),
        title('KABUKI', HALL_AT),
        title('PLATFORMS', DEVTOOLS_AT),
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
      (t) =>
        0.15 * now.night * ease(t, 6.8, 7) -
        mix(0.26, 0.12, now.night) * (1 - ease(t, 0.1, 0.6)),
    ),
    () => ({}),
  );
};

const factory = (put: Put, now: Now) => {
  put(
    'Effect',
    brick({
      size: SLAB,
      sizeAt: slab.sizeAt,
      colour: OTHERS.strong,
      ink: INK,
      glow: scanned(FLOOR / 2),
      label: {
        text: 'Effect',
        tall: 0.4,
        seen: (t) => pop(t, 1.15, 1.4),
      },
    }),
    slab.pose,
  );
  const layer = (
    name: string,
    size: Size,
    from: number,
    at: { readonly x?: number; readonly y: number },
    paint: { readonly colour: Hex; readonly ink: Hex },
    label: { readonly tall: number; readonly middle?: number },
    start?: Size,
  ) => {
    const { sizeAt, pose, seen } = growing(size, from, start);
    put(
      name,
      brick({
        size,
        sizeAt,
        ...paint,
        glow: scanned(at.y + size[1] / 2),
        label: { text: name, seen, ...label },
      }),
      (t) => {
        const { y, scale } = pose(t);
        return { x: at.x ?? 0, y: at.y + y, scale };
      },
    );
  };
  const mine = { colour: MINE.soft, ink: INK };
  PARTS.forEach(({ x, tool, giant, platform }, i) => {
    const late = i * 0.035;
    if (giant)
      layer(
        giant,
        [WIDE, GIANT, DEEP],
        1.26 + late,
        { x, y: FLOOR },
        { colour: OTHERS.soft, ink: INK },
        { tall: 0.32 },
      );
    const tall = giant ? TOOL : TOOL + GIANT;
    layer(
      tool,
      [WIDE, tall, DEEP],
      2.26 + late,
      { x, y: giant ? FLOOR + GIANT : FLOOR },
      mine,
      { tall: 0.44, middle: tall - TOOL / 2 },
    );
    const opens = 4.26 + late;
    layer(
      platform,
      [WIDE, HALL, DEEP],
      opens,
      { x, y: HALL_AT },
      { colour: MINE.pale, ink: INK },
      { tall: 0.42, middle: HALL - 0.62 },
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
          const u = pop(t, opens + 0.2, opens + 0.42);
          return {
            x,
            y: HALL_AT + 0.38 + 0.72 * (1 - u),
            z: side * (DEEP / 2),
            turn: side > 0 ? 0 : 180,
            scale: side > 0 || t > 7 ? Math.max(0, u) : 0,
          };
        },
      );
  });
  layer(
    'Kabuki',
    [LONG + 0.6, KABUKI, DEEP + 0.4],
    3.26,
    { y: KABUKI_AT },
    { colour: MINE.strong, ink: INK },
    { tall: 0.46 },
    [3, KABUKI, 3],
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
            { colour: MINE.soft, glow: () => 0.5 },
          ),
        );
        return { object };
      },
    }),
    (t) => ({
      y: scanAt(t) + 0.06,
      scale:
        mix(0.9, 1, ease(t, 5.12, 5.22)) * mix(1, 0.93, ease(t, 5.48, 5.58)),
      ...(t > 5.12 && t < 5.58 ? {} : { scale: 0 }),
    }),
  );
  layer(
    'DevTools',
    [LONG + 0.3, DEVTOOLS, DEEP + 0.3],
    5.46,
    { y: DEVTOOLS_AT },
    mine,
    { tall: 0.46 },
    [LONG + 0.3, DEVTOOLS, DEEP + 0.3],
  );
  const roof: Size = [LONG + 0.9, ROOF, DEEP + 0.7];
  const { sizeAt, pose } = growing(roof, 6.36);
  put(
    'roof',
    custom({
      size: roof,
      build: (workshop) => {
        const body = stretchy(roof, { corner: 0.5, edge: 0.24 });
        const object = workshop.solid(body.shape, {
          colour: MINE.roof,
          rough: 1,
        });
        object.frustumCulled = false;
        return { object, frame: (t) => body.to(sizeAt(t)) };
      },
    }),
    (t) => {
      const { y, scale } = pose(t);
      return { y: ROOF_AT + y, scale };
    },
  );
  put(
    'roof teeth',
    sawtooth({
      wide: LONG - 0.6,
      deep: 4.4,
      tall: TEETH,
      colour: MINE.roof,
      teeth: 4,
      glass: MINE.glass,
      glow: () => 0.4,
    }),
    (t) => ({
      y: ROOF_AT + ROOF - 0.05 - (TEETH + 0.1) * (1 - pop(t, 6.62, 6.9, 0.6)),
      turn: 180,
      scale: t > 6.62 ? 1 : 0,
    }),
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
        letItSnow(put, now, shape);
        words(raised, now, shape);
        factory(raised, now);
        growCity(put, now);
        lightStreets(put, now, shape);
        const lens = 24;
        look([
          {
            at: 0,
            y: 3.4,
            turn: turnAt(0),
            tilt: 13,
            wide: 33,
            tall: 22,
            lens,
          },
          {
            at: 1,
            y: 3.4,
            turn: turnAt(1),
            tilt: 13,
            wide: 36,
            tall: 25,
            lens,
          },
          {
            at: 2,
            y: 3.8,
            turn: turnAt(2),
            tilt: 13,
            wide: 37,
            tall: 25,
            lens,
          },
          {
            at: 3,
            y: 4.3,
            turn: turnAt(3),
            tilt: 13,
            wide: 38,
            tall: 25,
            lens,
          },
          {
            at: 4,
            y: 4.8,
            turn: turnAt(4),
            tilt: 13,
            wide: 39,
            tall: 25.2,
            lens,
          },
          {
            at: 5,
            y: 5.8,
            turn: turnAt(5),
            tilt: 13,
            wide: 41,
            tall: 25.4,
            lens,
          },
          {
            at: 6,
            y: 6.3,
            turn: turnAt(6),
            tilt: 13,
            wide: 42.5,
            tall: 25.6,
            lens,
          },
          {
            at: 7,
            y: 6.8,
            turn: turnAt(7),
            tilt: 12.5,
            wide: 44,
            tall: 26,
            lens,
          },
          {
            at: 8,
            y: 5,
            turn: turnAt(8),
            tilt: 22,
            wide: 78,
            tall: 50,
            lens,
          },
          {
            at: 9,
            y: 21,
            turn: turnAt(8) + 6,
            tilt: 19,
            wide: 88,
            tall: 58,
            lens,
          },
        ]);
      },
      { shape },
    ),
};
