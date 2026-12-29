import type { Hex } from '@kestack/film-toolkit';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chances, heap, model, type Shop, smooth } from '../kit.ts';
import { brick, pieces, type Spot } from '../leave-the-desk/shapes.ts';
import { made, type Made } from '../made.ts';
import benchModel from '../models/how-it-works-bench.json';
import bridgeModel from '../models/how-it-works-bridge.json';
import churchModel from '../models/how-it-works-church.json';
import homeModel from '../models/how-it-works-home.json';
import house1 from '../models/how-it-works-house-1.json';
import house2 from '../models/how-it-works-house-2.json';
import house3 from '../models/how-it-works-house-3.json';
import roomModel from '../models/how-it-works-room.json';
import serversModel from '../models/how-it-works-servers.json';
import studioModel from '../models/how-it-works-studio.json';
import tree1 from '../models/how-it-works-tree-1.json';
import tree2 from '../models/how-it-works-tree-2.json';
import tree3 from '../models/how-it-works-tree-3.json';
import {
  BRIDGE,
  buildLand,
  HOME,
  land,
  PATHS,
  SERVERS,
  shore,
  STREETS,
  STUDIO,
} from './land.ts';
import { ROOM } from './view.ts';

type Glow = (t: number) => number;

/** Lamplight behind a pane: it fades in over the dark glass. */
const lightPane = (shop: Shop, shape: THREE.BufferGeometry, on: Glow) => {
  const white = new THREE.DataTexture(
    new Uint8Array([255, 255, 255, 255]),
    1,
    1,
  );
  white.needsUpdate = true;
  const pane = shop.print(shape, { as: 'ink', map: white }, '#ffd48a');
  return {
    pane,
    show: (t: number) => {
      const seen = on(t);
      pane.visible = seen > 0.01;
      shop.fade(pane, seen);
    },
  };
};

/** A building from its models: its windows are lit by `lamps`, and `dims` below zero puts it in the shade. */
const building = (
  models: readonly (readonly [Made, number])[],
  lamps: Glow,
  dims: Glow,
) =>
  model([1, 1, 1], (shop, group) => {
    const shows: ((t: number) => void)[] = [];
    for (const [one, size] of models) {
      const inside = new THREE.Group();
      inside.scale.setScalar(size);
      group.add(inside);
      const isLight = (part: string) => part.startsWith('light');
      const names = [...new Set(one.map(({ part }) => part))].filter(
        (part) => !isLight(part),
      );
      const shines: Record<string, Glow> = Object.fromEntries(
        names.map((name) => [name, dims]),
      );
      for (const name of ['shade', 'bulb'])
        shines[name] = (t) => lamps(t) * 0.7;
      made(
        shop,
        inside,
        one.filter(({ part }) => !isLight(part)),
        { rough: 0.85, glow: shines },
      );
      pieces(one.filter(({ part }) => isLight(part))).forEach(
        ({ shape }, i) => {
          const { pane, show } = lightPane(shop, shape, (t) =>
            smooth(lamps(t) * 1.5 - i * 0.2),
          );
          inside.add(pane);
          shows.push(show);
        },
      );
    }
    return (t) => {
      for (const show of shows) show(t);
    };
  });

/** Home stands in the scale of its room, the studio in one of its own, with real furniture. */
export const home = (lamps: Glow, dims: Glow) =>
  building(
    [
      [homeModel, ROOM],
      [roomModel, ROOM],
    ],
    lamps,
    dims,
  );
export const studio = (lamps: Glow, dims: Glow) =>
  building(
    [
      [studioModel, 0.3],
      [benchModel, ROOM],
    ],
    lamps,
    dims,
  );

/** From the desk one can see the servers: how far a place is from that view. */
const besideView = (x: number, z: number) => {
  const long = HOME.z - z;
  const beside =
    x - HOME.x - (long * (SERVERS.x + 6 - HOME.x)) / (HOME.z - SERVERS.z);
  return long < 0 ? 9 : Math.max(beside - long * 0.17, -beside - long * 0.34);
};

/** The houses of a town, along both sides of its streets. */
const houses = () => {
  const chance = chances(8);
  const found: { x: number; z: number; turn: number }[] = [];
  for (const street of STREETS)
    for (const side of [-1, 1])
      for (let i = 5; i < street.points.length - 2; i += 2) {
        const [a, b] = [street.points[i - 1]!, street.points[i + 1]!];
        const long = Math.hypot(b.x - a.x, b.z - a.z);
        const off = side * (1.35 + chance() * 0.25);
        const x = street.points[i]!.x - ((b.z - a.z) / long) * off;
        const z = street.points[i]!.z + ((b.x - a.x) / long) * off;
        const free =
          shore(x, z) > 1.5 &&
          besideView(x, z) > 0.8 &&
          [...PATHS, ...STREETS].every((path) => path.near(x, z).off > 1.2) &&
          Math.hypot(x - CHURCH.x, z - CHURCH.z) > 2.6 &&
          found.every((one) => Math.hypot(one.x - x, (one.z - z) * 0.8) > 1.85);
        if (free) found.push({ x, z, turn: (chance() - 0.5) * 0.5 - x * 0.02 });
      }
  return found;
};

const CHURCH = { x: -6.2, z: -9.8 } as const;
/** Woods: the middle, how wide, how many trees and how big. */
const WOODS = [
  [-27, -13, 10, 46, 1], [27, -15, 11, 60, 1], [-21, 4, 7, 14, 1], [21, 3, 7, 16, 1], [-12, -27, 9, 18, 0.9], [14, -31, 12, 30, 0.95],
  [-46, -34, 16, 40, 1.3], [44, -36, 18, 50, 1.3], [2, -46, 12, 16, 1.1], [-3, -14, 10, 14, 0.7], [10, -12, 10, 14, 0.7], [16, -56, 20, 30, 1.3],
] as const; // prettier-ignore

/** Only some of the tall houses are ochre. */
const WALLS: readonly Hex[] = [
  '#e6d5b4',
  '#c9917a',
  '#e6d5b4',
  '#d6a046',
  '#b9bfa0',
  '#dcc7a2',
  '#c9917a',
];

const LEAVES: readonly Hex[] = [
  '#4f7354',
  '#5d8055',
  '#7c9355',
  '#4f7354',
  '#db934b',
  '#5d8055',
  '#c9a349',
  '#5d8055',
  '#4f7354',
];

/** Everything outside that stands still. */
export const country = (lamps: Glow) =>
  model([1, 1, 1], (shop, group) => {
    const pile = heap(shop, group, 0.9);
    const lit: THREE.BufferGeometry[][] = [[], [], [], []];
    buildLand(pile);
    const place = (
      shapes: ReturnType<typeof pieces>,
      [x, y, z]: Spot,
      turn: number,
      size: number,
      paint?: Hex,
    ) => {
      for (const { part, colour, shape } of shapes) {
        const sized = shape.clone().scale(size, size, size);
        if (part.startsWith('light'))
          lit[Math.abs(Math.round(x * 3)) % 4]!.push(
            sized.rotateY(turn).translate(x, y, z),
          );
        else
          pile.put(
            sized,
            paint && (part === 'crown' || colour === '#d6a046')
              ? paint
              : colour,
            [x, y, z],
            turn,
          );
      }
    };
    const kinds = new Map<Made, ReturnType<typeof pieces>>();
    const of = (one: Made) => {
      const known = kinds.get(one) ?? pieces(one);
      kinds.set(one, known);
      return known;
    };
    const standing = houses();
    standing.forEach(({ x, z, turn }, i) =>
      place(
        of([house1, house3, house2, house1, house2][i % 5]!),
        [x, land(x, z), z],
        turn,
        i % 5 === 2 ? 0.92 : 0.86,
        WALLS[i % WALLS.length]!,
      ),
    );
    place(
      of(churchModel),
      [CHURCH.x, land(CHURCH.x, CHURCH.z), CHURCH.z],
      0.15,
      0.94,
    );
    place(of(bridgeModel), [BRIDGE.x, BRIDGE.y - 0.16, BRIDGE.z], 0, 0.56);
    place(of(serversModel), [SERVERS.x, SERVERS.y, SERVERS.z], 0.12, 1.3);

    // A white fence round the garden of home.
    const corner = [
      [-10.6, 2.2],
      [-10.7, 4.9],
      [-7.95, 5.15],
    ] as const;
    corner.slice(1).forEach(([x2, z2], i) => {
      const [x1, z1] = corner[i]!;
      const long = Math.hypot(x2 - x1, z2 - z1);
      const turn = Math.atan2(z1 - z2, x2 - x1);
      const many = Math.round(long / 0.075);
      for (let j = 0; j <= many; j += 1) {
        const [x, z] = [
          x1 + ((x2 - x1) * j) / many,
          z1 + ((z2 - z1) * j) / many,
        ];
        const at: Spot = [x, land(x, z) - 0.02, z];
        pile.put(
          brick([0.026, 0.23, 0.012], [0, 0, 0], 0.003),
          '#efe6d3',
          at,
          turn,
        );
        if (j < many)
          for (const y of [0.07, 0.16])
            pile.put(
              brick(
                [long / many, 0.018, 0.01],
                [long / many / 2, y, -0.01],
                0.002,
              ),
              '#efe6d3',
              at,
              turn,
            );
      }
    });

    const chance = chances(21);
    const trees = [tree1, tree2, tree1, tree3, tree2].map(of);
    const planted: (readonly [number, number])[] = [];
    const plant = (
      x: number,
      z: number,
      size: number,
      kind: number,
      leaves: Hex,
    ) => {
      planted.push([x, z]);
      place(
        trees[kind]!,
        [x, land(x, z) - 0.05, z],
        chance() * 6,
        size,
        kind === 3 ? '#42674f' : leaves,
      );
    };
    plant(-11.3, 2.2, 1.1, 0, '#4f7354');
    plant(-10.9, 0.6, 0.85, 1, '#7c9355');
    plant(-5.6, 2, 0.62, 1, '#db934b');
    plant(5.9, 0.6, 0.7, 1, '#7c9355');
    plant(11.2, 1.4, 1.05, 0, '#5d8055');
    plant(12.4, 2.6, 0.8, 1, '#db934b');
    for (const [cx, cz, wide, count, size] of WOODS)
      for (let left = count, tries = 0; left > 0 && tries < 400; tries += 1) {
        const [a, r] = [chance() * 6.283, Math.sqrt(chance()) * wide];
        const [x, z] = [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
        const clear =
          shore(x, z) > 0.9 &&
          [...PATHS, ...STREETS].every((path) => path.near(x, z).off > 0.75) &&
          Math.hypot(x - HOME.x - 0.3, z - HOME.z) > 3 &&
          Math.hypot(x - STUDIO.x - 0.2, z - STUDIO.z) > 3 &&
          besideView(x, z) > 0.4 &&
          standing.every((one) => Math.hypot(one.x - x, one.z - z) > 1.35) &&
          planted.every(([px, pz]) => Math.hypot(px - x, pz - z) > 1.1 * size);
        if (!clear) continue;
        left -= 1;
        plant(
          x,
          z,
          size * (0.62 + chance() * 0.5),
          Math.floor(chance() * 5),
          LEAVES[Math.floor(chance() * LEAVES.length)]!,
        );
      }
    pile.done();
    const shows = lit.map((shapes, i) => {
      const { pane, show } = lightPane(shop, mergeGeometries(shapes), (t) =>
        smooth(lamps(t) * 1.6 - i * 0.2),
      );
      group.add(pane);
      return show;
    });
    return (t) => {
      for (const show of shows) show(t);
    };
  });
