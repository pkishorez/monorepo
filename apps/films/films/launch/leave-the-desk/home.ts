import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { heap, model } from '../kit.ts';
import { garden } from './garden.ts';
import { type Heap, METRES } from './land.ts';
import { lightPane } from './railway.ts';
import { DOORS, furnish, ROOM, WINDOW } from './room.ts';
import { brick, cut, gable, lump, post, rect, roof } from './shapes.ts';

/*
 * The house is drawn in metres: 9 wide, 8 deep with its back part, and 8.5 to
 * the ridge. It stands on y = 0, in the middle of its front part.
 */
type Hex = `#${string}`;
const OUTSIDE = '#efe0c4';
const INSIDE = '#d9a184';
const TRIM = '#f7eeda';
const TILES = '#a9513a';
const DOOR = '#2f6361';
const GLASS = '#56605c';

/** The house: half its width and depth, and where its walls end. */
const HALF = 4.5;
const DEEP = 2.12;
const EAVES = 5.75;
const RIDGE = 8.35;

/** The room of the desk is upstairs on the left. This is the middle of its floor. */
export const UPSTAIRS = { x: -2.05, y: 3, z: 0 } as const;

type Box = readonly [number, number, number, number];
const moved = ([x1, y1, x2, y2]: Box, up: number): Box => [
  x1 + UPSTAIRS.x,
  y1 + up,
  x2 + UPSTAIRS.x,
  y2 + up,
];

/** The walls, with a true room upstairs behind them. */
const walls = ({ put }: Heap) => {
  const { x, z, high } = ROOM;
  const { x: mid, y: floor } = UPSTAIRS;
  put(brick([HALF * 2, floor - 0.1, DEEP * 2], [0, 0, 0], 0.02), OUTSIDE);
  put(
    brick(
      [HALF - mid - x, EAVES - 2.9, DEEP * 2],
      [(HALF + mid + x) / 2, 2.9, 0],
      0.02,
    ),
    OUTSIDE,
  );
  put(
    brick(
      [HALF + mid - x, EAVES - 2.9, DEEP * 2],
      [(mid - x - HALF) / 2, 2.9, 0],
      0.02,
    ),
    OUTSIDE,
  );
  for (const [hole, side] of [
    [WINDOW, -1],
    [DOORS, 1],
  ] as const) {
    const outer = rect(new THREE.Shape(), [
      -HALF + 0.02,
      2.9,
      mid + x + 0.1,
      EAVES,
    ]);
    outer.holes.push(rect(new THREE.Path(), moved(hole, floor)));
    put(
      cut(outer, 0.18, 0.008).translate(0, 0, side > 0 ? z + 0.04 : -DEEP),
      OUTSIDE,
    );
    const inner = rect(new THREE.Shape(), [
      mid - x,
      floor - 0.05,
      mid + x,
      floor + high,
    ]);
    inner.holes.push(rect(new THREE.Path(), moved(hole, floor)));
    put(
      cut(inner, 0.03, 0.003).translate(0, 0, side > 0 ? z : -z - 0.03),
      INSIDE,
    );
    put(
      brick([1.05, 0.1, 0.02], [mid + 1.7, floor, side * (z - 0.01)], 0.006),
      TRIM,
    );
    put(
      brick([1.05, 0.1, 0.02], [mid - 1.7, floor, side * (z - 0.01)], 0.006),
      TRIM,
    );
  }
  put(brick([2.3, 0.1, 0.02], [mid, floor, -z + 0.01], 0.006), TRIM);
  for (const side of [-1, 1]) {
    put(
      brick([0.03, high, z * 2], [mid + side * (x + 0.005), floor, 0], 0.004),
      INSIDE,
    );
    put(
      brick([0.02, 0.1, z * 2], [mid + side * (x - 0.02), floor, 0], 0.006),
      TRIM,
    );
  }
  // Floor boards, and the ceiling.
  for (let i = 0; i < 18; i += 1)
    put(
      brick(
        [0.246, 0.02, z * 2 + 0.1],
        [mid + (i - 8.5) * 0.25, floor, 0],
        0.003,
      ),
      i % 3 ? '#c39464' : '#b98757',
    );
  put(
    brick([x * 2 + 0.1, 0.14, z * 2 + 0.1], [mid, floor + high, 0], 0.01),
    '#ecd8b8',
  );
  // The back part of the house, lower than the front.
  put(brick([3, 3.6, 4], [2.9, 0, -DEEP - 1.9], 0.02), OUTSIDE);
  put(
    gable(3, 1.3, 4)
      .rotateY(Math.PI / 2)
      .translate(2.9, 3.58, -DEEP - 1.9),
    OUTSIDE,
  );
  for (const slope of roof([4.3, 1.5, 3.6], 0.14, 3.6))
    put(slope.rotateY(Math.PI / 2).translate(2.9, 0, -DEEP - 1.7), TILES);
};

/** The window behind the desk: frame, bars, a deep sill and curtains. */
const window_ = ({ put: lay }: Heap) => {
  const put = (shape: THREE.BufferGeometry, colour: Hex) =>
    lay(shape, colour, [UPSTAIRS.x, UPSTAIRS.y, 0]);
  const { z } = ROOM;
  const [x1, y1, x2, y2] = WINDOW;
  const [wide, tall] = [x2 - x1, y2 - y1];
  const bar = (w: number, h: number, x: number, y: number) =>
    put(brick([w, h, 0.05], [x, y, -z - 0.1], 0.008), TRIM);
  for (const x of [x1 + 0.025, x2 - 0.025]) bar(0.05, tall, x, y1);
  for (const y of [y1, y2 - 0.05]) bar(wide, 0.05, 0, y);
  for (const x of [-wide / 6, wide / 6]) bar(0.035, tall, x, y1);
  bar(wide, 0.025, 0, y1 + tall * 0.66);
  put(brick([wide + 0.2, 0.035, 0.24], [0, y1 - 0.035, -z + 0.02], 0.01), TRIM);
  put(
    brick([wide + 0.2, 0.06, 0.12], [0, y1 - 0.06, -DEEP - 0.04], 0.01),
    TRIM,
  );
  for (const side of [-1, 1])
    put(
      brick(
        [0.07, tall + 0.1, 0.02],
        [side * (wide / 2 + 0.035), y1, -z + 0.01],
        0.006,
      ),
      TRIM,
    );
  put(brick([wide + 0.2, 0.08, 0.025], [0, y2, -z + 0.012], 0.006), TRIM);
  put(
    post(0.012, 0.012, wide + 0.9, [0, -(wide + 0.9) / 2, 0], 10)
      .rotateZ(Math.PI / 2)
      .translate(0, y2 + 0.1, -z + 0.09),
    '#8a5f3e',
  );
  for (const side of [-1, 1]) {
    const folds = new THREE.Shape();
    const fold = (u: number) => 0.022 * Math.sin(u * Math.PI * 10);
    for (let i = 0; i <= 48; i += 1)
      folds.lineTo((i / 48) * 0.36, fold(i / 48) + 0.008);
    for (let i = 48; i >= 0; i -= 1)
      folds.lineTo((i / 48) * 0.36, fold(i / 48) - 0.008);
    put(
      new THREE.ExtrudeGeometry(folds, {
        depth: tall + 0.3,
        bevelEnabled: false,
      })
        .rotateX(-Math.PI / 2)
        .translate(side * (wide / 2 + 0.08) - 0.18, y1 - 0.2, -z + 0.09),
      '#e8cfa9',
    );
  }
};

/** Doors that stand open to a balcony, where the camera leaves the room. */
const balcony = ({ put: lay }: Heap) => {
  const put = (shape: THREE.BufferGeometry, colour: Hex) =>
    lay(shape, colour, [UPSTAIRS.x, UPSTAIRS.y, DEEP]);
  const [x1, , x2, y2] = DOORS;
  put(brick([x2 - x1 + 0.24, 0.12, 0.08], [0, y2, 0], 0.02), TRIM);
  for (const side of [-1, 1]) {
    put(brick([0.12, y2, 0.08], [side * (x2 + 0.06), 0, 0], 0.02), TRIM);
    // One leaf of the door, folded back against the wall.
    const leaf = side * (x2 + 0.62);
    put(brick([0.98, y2 - 0.04, 0.05], [leaf, 0.02, 0.05], 0.012), DOOR);
    for (const y of [0.42, 1.28])
      put(brick([0.74, 0.76, 0.02], [leaf, y, 0.07], 0.008), GLASS);
  }
  put(brick([4.6, 0.14, 1], [0, -0.16, 0.5], 0.03), '#d8cbb4');
  for (const x of [-1.9, 0, 1.9])
    put(brick([0.12, 0.36, 0.7], [x, -0.5, 0.36], 0.03), '#a8693f');
  put(brick([4.6, 0.06, 0.07], [0, 0.92, 0.95], 0.02), TRIM);
  put(brick([4.6, 0.04, 0.05], [0, 0.04, 0.95], 0.015), TRIM);
  for (const end of [-2.27, 2.27])
    for (const y of [0.04, 0.92])
      put(brick([0.06, 0.05, 0.95], [end, y, 0.48], 0.015), TRIM);
  for (let i = 0; i <= 24; i += 1)
    put(
      brick([0.035, 0.9, 0.035], [-2.27 + (i * 4.54) / 24, 0, 0.95], 0.01),
      TRIM,
    );
};

/** What is on the walls and on the roof. */
const outside = ({ put }: Heap) => {
  const front = DEEP;
  const pane = (x: number, y: number, w = 0.95, h = 1.3) => {
    put(brick([w + 0.2, h + 0.2, 0.08], [x, y - 0.1, front], 0.02), TRIM);
    put(brick([w, h, 0.08], [x, y, front + 0.02], 0.01), GLASS);
    put(brick([0.05, h, 0.03], [x, y, front + 0.06], 0.01), TRIM);
    put(brick([w, 0.05, 0.03], [x, y + h * 0.6, front + 0.06], 0.01), TRIM);
    put(brick([w + 0.36, 0.07, 0.2], [x, y - 0.16, front + 0.05], 0.02), TRIM);
  };
  for (const x of [-3.2, -1, 3.35]) pane(x, 1);
  for (const x of [1.55, 3.35]) pane(x, 3.95);
  // Boxes of flowers under two of them.
  for (const [x, y] of [
    [-3.2, 0.72],
    [-1, 0.72],
    [3.35, 0.72],
  ] as const) {
    put(brick([1.1, 0.2, 0.24], [x, y, front + 0.14], 0.03), '#955a35');
    for (let i = 0; i < 7; i += 1)
      put(
        lump(0.1, [x - 0.45 + i * 0.15, y + 0.24, front + 0.15], 0.9, 10),
        i % 2 ? '#d9a7a0' : '#6f8a5e',
      );
  }
  // The door is 2.05 high and 0.9 wide.
  const at = 1.45;
  put(brick([1.12, 2.3, 0.1], [at, 0.1, front], 0.02), TRIM);
  put(brick([0.9, 2.05, 0.1], [at, 0.2, front + 0.03], 0.02), DOOR);
  for (const [y, h] of [
    [0.4, 0.62],
    [1.18, 0.86],
  ] as const)
    put(brick([0.6, h, 0.03], [at, y, front + 0.075], 0.012), '#3b7673');
  put(lump(0.04, [at + 0.34, 1.15, front + 0.12], 1), '#d9a95a');
  put(brick([1.7, 0.18, 0.9], [at, 0, front + 0.4], 0.03), '#d8cbb4');
  put(brick([1.6, 0.09, 0.8], [at, 2.55, front + 0.36], 0.03), TILES);
  put(
    brick([0.13, 0.24, 0.12], [at + 0.8, 1.8, front + 0.06], 0.02),
    '#4a413a',
  );
  // A foot of stone, posts at the corners, and a board under the roof.
  put(
    brick([HALF * 2 + 0.1, 0.42, DEEP * 2 + 0.1], [0, -0.2, 0], 0.025),
    '#cbb999',
  );
  for (const x of [-HALF + 0.08, HALF - 0.08])
    put(brick([0.2, EAVES - 0.2, 0.06], [x, 0.2, front], 0.02), TRIM);
  put(
    brick([HALF * 2, 0.2, 0.06], [0, EAVES - 0.22, front + 0.01], 0.02),
    TRIM,
  );

  // The roof, with its rows of tiles.
  const [wide, rise, deep] = [HALF * 2 + 0.7, RIDGE - EAVES, DEEP * 2 + 0.9];
  put(
    gable(deep - 0.7, rise - 0.3, HALF * 2 - 0.02).translate(
      0,
      EAVES - 0.02,
      0,
    ),
    OUTSIDE,
  );
  for (const slope of roof([wide, rise, deep], 0.12, EAVES - 0.1))
    put(slope, TILES);
  const lean = Math.atan2(rise, deep / 2);
  const long = Math.hypot(rise, deep / 2);
  for (const side of [-1, 1])
    for (let row = 0; row < 10; row += 1) {
      const u = (row + 0.5) / 10;
      put(
        brick([wide + 0.02, 0.05, long / 10 + 0.05], [0, 0, 0], 0.02)
          .rotateX(side * (lean - 0.06))
          .translate(0, EAVES - 0.05 + rise * (1 - u), (side * deep * u) / 2),
        row % 2 ? '#b35c42' : TILES,
      );
    }
  put(
    post(0.11, 0.11, wide + 0.04, [0, 0, 0], 14)
      .rotateZ(Math.PI / 2)
      .translate(wide / 2 + 0.02, RIDGE - 0.02, 0),
    '#8f4230',
  );
  put(brick([0.75, 1.9, 0.6], [2.9, RIDGE - 0.95, -0.5], 0.03), '#d3a184');
  put(brick([0.9, 0.13, 0.75], [2.9, RIDGE + 0.9, -0.5], 0.03), TRIM);
  for (const x of [-0.17, 0.17])
    put(post(0.12, 0.1, 0.3, [2.9 + x, RIDGE + 1, -0.5], 14), '#b0593c');
};

/**
 * Home, 1 unit to 4 metres. By `lit` the window of the room shines,
 * which tells the computer from far away.
 */
export const home = (lit: (t: number) => number) =>
  model([1, 1, 1], (shop, group) => {
    const metres = new THREE.Group();
    metres.scale.setScalar(1 / METRES);
    group.add(metres);
    const pile = heap(shop, metres, 0.75);
    walls(pile);
    window_(pile);
    balcony(pile);
    outside(pile);
    garden(pile, DEEP);
    pile.done();
    const room = new THREE.Group();
    room.position.set(UPSTAIRS.x, UPSTAIRS.y, UPSTAIRS.z);
    metres.add(room);
    const things = heap(shop, room, 0.75);
    furnish(things);
    things.done();
    const [x1, y1, x2, y2] = moved(DOORS, UPSTAIRS.y);
    const { pane, show } = lightPane(
      shop,
      mergeGeometries([
        new THREE.PlaneGeometry(x2 - x1, y2 - y1).translate(
          (x1 + x2) / 2,
          (y1 + y2) / 2,
          ROOM.z + 0.1,
        ),
      ]),
      '#ffd28a',
      lit,
    );
    metres.add(pane);
    return show;
  });
