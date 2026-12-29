import * as THREE from 'three';
import { heap, model } from '../kit.ts';
import { brick, cut, lump, post, rect } from '../leave-the-desk/shapes.ts';

type Heap = ReturnType<typeof heap>;

/** The room is drawn with 7.6 units to the metre. In the set, 4 metres are one unit. */
const METRE = 7.6;
export const SMALL = 0.25 / METRE;
/** The house stands on a hill, 15 metres over the town. */
export const UP = 3.75;
/** Real sizes: a phone 15 cm tall, a laptop 33 cm wide. Both are models of another size. */
export const PHONE = (0.15 * METRE) / 4.03;
export const LAPTOP = (0.33 * METRE) / 6.3;
export const TABLE = { x: -8, y: 3.4, z: 2 } as const;
export const DESK = { x: 10, y: 5.6, z: -5.6 } as const;
export const CHAIR = { x: -3.6, z: -4.2, turn: -0.42 } as const;
export const LAMP = { x: -7.6, y: 7.9, z: -7.2 } as const;
/** The wall at the back, and its windows as left, foot, right and top. */
export const WALL = -10;
const WINDOWS = [[-16.5, 3.4, -7.8, 14], [3.4, 4.4, 17.2, 15.4]] as const; // prettier-ignore

const [PLASTER, TRIM, WOOD, DARK_WOOD] = [
  '#d3a487',
  '#f3e8d3',
  '#9d6d49',
  '#8a5434',
] as const;
const [TEAL, DEEP_TEAL, CLAY, OCHRE] = [
  '#3b7673',
  '#2f6361',
  '#c0694a',
  '#d9a34e',
] as const;

const spun = (points: readonly (readonly [number, number])[]) =>
  new THREE.LatheGeometry(
    points.map(([r, y]) => new THREE.Vector2(r, y)),
    40,
  );

const curtain = (tall: number) => {
  const folds = new THREE.Shape();
  const line = (u: number, out: number) =>
    [u * 1.7, 0.13 * Math.sin(u * Math.PI * 9) + out] as const;
  const steps = 60;
  folds.moveTo(...line(0, 0.05));
  for (let i = 1; i <= steps; i += 1) folds.lineTo(...line(i / steps, 0.05));
  for (let i = steps; i >= 0; i -= 1) folds.lineTo(...line(i / steps, -0.05));
  return new THREE.ExtrudeGeometry(folds, {
    depth: tall,
    bevelEnabled: false,
  }).rotateX(-Math.PI / 2);
};

const shell = ({ put }: Heap) => {
  const wall = rect(new THREE.Shape(), [-46, 0, 46, 19.8]);
  for (const spot of WINDOWS) wall.holes.push(rect(new THREE.Path(), spot));
  put(cut(wall, 0.9, 0.03).translate(0, 0, WALL - 0.9), PLASTER);
  for (let i = -30; i < 30; i += 1)
    put(
      brick([1.44, 0.1, 40], [i * 1.46, 0, WALL + 20], 0.02),
      i % 3 ? '#b98757' : '#ad7c4e',
    );
  put(brick([92, 0.9, 0.18], [0, 0.05, WALL + 0.06], 0.05), TRIM);
  for (const [x1, y1, x2, y2] of WINDOWS) {
    const [wide, tall, mid] = [x2 - x1, y2 - y1, (x1 + x2) / 2];
    const bar = (w: number, h: number, x: number, y: number, deep = 0.4) =>
      put(brick([w, h, deep], [x, y, WALL - 0.45], 0.04), TRIM);
    for (const x of [x1 + 0.14, x2 - 0.14]) bar(0.28, tall, x, y1);
    for (const y of [y1, y2 - 0.28]) bar(wide, 0.28, mid, y);
    // Bars only at the sides: the middle of the big window stays open.
    for (const x of wide > 10 ? [x1 + 3, x2 - 3] : [mid])
      bar(0.22, tall, x, y1, 0.3);
    put(
      brick([wide + 1.2, 0.26, 1.3], [mid, y1 - 0.24, WALL + 0.3], 0.07),
      TRIM,
    );
    put(
      brick([wide + 1, 0.42, 0.2], [mid, y2 + 0.02, WALL + 0.06], 0.05),
      TRIM,
    );
    for (const side of [-1, 1])
      put(
        brick(
          [0.42, tall + 0.1, 0.18],
          [side * (wide / 2 + 0.2) + mid, y1, WALL + 0.06],
          0.05,
        ),
        TRIM,
      );
    put(
      post(0.09, 0.09, wide + 4.4, [0, -(wide + 4.4) / 2, 0], 14)
        .rotateZ(Math.PI / 2)
        .translate(mid, y2 + 0.95, WALL + 0.6),
      DARK_WOOD,
    );
    for (const side of [-1, 1])
      put(curtain(y2 + 0.6), '#dcbf95', [
        side * (wide / 2 + 0.95) + mid - 0.85,
        0.2,
        WALL + 0.6,
      ]);
  }
};

const armchair = ({ put }: Heap) => {
  const at = [CHAIR.x, 0, CHAIR.z] as const;
  const add = (shape: THREE.BufferGeometry, colour: `#${string}`) =>
    put(shape, colour, at, CHAIR.turn);
  add(brick([5.4, 1.2, 5.2], [0, 1, 0], 0.16), DEEP_TEAL);
  add(brick([4, 0.95, 4.5], [0, 2.15, 0.35], 0.34), TEAL);
  add(
    brick([4.1, 4.5, 1.1], [0, 0, 0], 0.4)
      .rotateX(-0.16)
      .translate(0, 2.5, -1.75),
    TEAL,
  );
  add(
    brick([5.2, 5.4, 0.8], [0, 0, 0], 0.3)
      .rotateX(-0.16)
      .translate(0, 1.7, -2.35),
    DEEP_TEAL,
  );
  for (const side of [-1, 1]) {
    add(brick([0.95, 3.1, 5.1], [side * 2.5, 1.1, 0.05], 0.3), DEEP_TEAL);
    add(brick([1.15, 0.5, 5.2], [side * 2.5, 3.85, 0.08], 0.22), TEAL);
    for (const z of [-2.1, 2.1])
      add(post(0.13, 0.2, 1.05, [side * 2.35, 0, z]), DARK_WOOD);
  }
  add(
    brick([2.2, 2.1, 0.7], [0, 0, 0], 0.32)
      .rotateX(-0.34)
      .rotateY(0.1)
      .translate(-0.6, 3.05, -0.9),
    OCHRE,
  );
};

const lowTable = ({ put }: Heap) => {
  const { x, y, z } = TABLE;
  put(brick([9.2, 0.3, 4.6], [x, y - 0.3, z], 0.08), WOOD);
  put(brick([8.4, 0.42, 3.9], [x, y - 0.7, z], 0.04), DARK_WOOD);
  for (const dx of [-4.1, 4.1]) for (const dz of [-1.8, 1.8])
    put(post(0.13, 0.22, y - 0.3, [x + dx, 0, z + dz]), DARK_WOOD); // prettier-ignore
  // A stand that holds the phone.
  put(brick([0.72, 0.1, 0.5], [x, y, z + 0.02], 0.03), '#c58a56');
  put(brick([0.44, 0.62, 0.07], [x, y + 0.08, z - 0.13], 0.03), '#c58a56');
  for (const [w, h, d, up, colour, turn] of [
    [1.75, 0.24, 1.25, 0, DEEP_TEAL, 0.2],
    [1.6, 0.2, 1.15, 0.24, TRIM, 0.05],
  ] as const)
    // prettier-ignore
    put(brick([w, h, d], [0, 0, 0], 0.03), colour, [x + 2.35, y + up, z - 1.1], turn);
  // A thick rug under it all.
  put(brick([17, 0.12, 11], [x + 1.6, 0.1, z - 1.6], 0.05), '#c98a6c');
  put(brick([15.8, 0.13, 9.8], [x + 1.6, 0.1, z - 1.6], 0.05), '#e8d5b3');
};

const mug = (
  { put }: Heap,
  [x, y, z]: readonly [number, number, number],
  colour: `#${string}`,
) => {
  put(spun([[0, 0], [0.26, 0], [0.3, 0.04], [0.31, 0.68], [0.29, 0.71], [0.265, 0.68], [0.25, 0.1], [0, 0.09]]), colour, [x, y, z]); // prettier-ignore
  put(new THREE.CircleGeometry(0.262, 32).rotateX(-Math.PI / 2), '#5a3b28', [
    x,
    y + 0.56,
    z,
  ]);
  put(
    new THREE.TorusGeometry(0.19, 0.045, 12, 28, Math.PI).rotateZ(-Math.PI / 2),
    colour,
    [x + 0.29, y + 0.36, z],
    0.4,
  );
};

const floorLamp = ({ put }: Heap) => {
  const { x, z } = LAMP;
  put(
    spun([
      [0, 0],
      [1, 0],
      [1.02, 0.1],
      [0.9, 0.18],
      [0, 0.22],
    ]),
    DARK_WOOD,
    [x, 0.1, z],
  );
  put(post(0.08, 0.08, 7.4, [x, 0.2, z]), DARK_WOOD);
};

const desk = ({ put }: Heap) => {
  const { x, y, z } = DESK;
  put(brick([12.2, 0.3, 5.2], [x, y - 0.3, z], 0.08), WOOD);
  put(brick([11.3, 0.75, 4.5], [x, y - 1.05, z], 0.05), DARK_WOOD);
  for (const dx of [-3.7, 0, 3.7]) {
    put(brick([3.4, 0.56, 0.1], [x + dx, y - 0.96, z + 2.26], 0.03), WOOD);
    put(lump(0.1, [x + dx, y - 0.68, z + 2.38]), OCHRE);
  }
  for (const dx of [-5.5, 5.5]) for (const dz of [-2, 2])
    put(post(0.15, 0.26, y - 0.3, [x + dx, 0, z + dz]), DARK_WOOD); // prettier-ignore
  mug({ put } as Heap, [x - 2.5, y, z + 0.5], CLAY);
  let up: number = y;
  for (const [w, h, d, colour, turn] of [
    [1.7, 0.24, 1.2, DEEP_TEAL, 0.14],
    [1.55, 0.2, 1.1, '#d9a7a0', -0.05],
    [1.4, 0.26, 1, OCHRE, 0.2],
  ] as const) {
    // prettier-ignore
    put(brick([w, h, d], [0, 0, 0], 0.03), colour, [x - 3.3, up, z - 1.2], turn);
    put(
      brick([w - 0.06, h - 0.07, 0.04], [0.03, 0.035, d / 2 - 0.01], 0.01),
      TRIM,
      [x - 3.3, up, z - 1.2],
      turn,
    );
    up += h;
  }
  // A plant at the end of the desk.
  const pot = [x + 3, y, z - 1.6] as const;
  put(spun([[0, 0], [0.42, 0], [0.62, 0.85], [0.66, 0.87], [0.66, 1], [0.55, 1], [0.5, 0.86], [0, 0.84]]), CLAY, pot); // prettier-ignore
  for (let i = 0; i < 11; i += 1) {
    const [a, lean] = [i * 2.4, i < 3 ? 0.18 : 0.62 + (i % 3) * 0.14];
    const leaf = new THREE.SphereGeometry(0.5, 14, 12)
      .scale(0.36, 1, 0.1)
      .translate(0, 0.55, 0)
      .scale(1.15, 1.35 + (i % 4) * 0.12, 1.15);
    put(
      leaf
        .rotateX(lean)
        .rotateY(a)
        .translate(Math.sin(a) * 0.12, 0.82, Math.cos(a) * 0.12),
      i % 2 ? '#5f7f58' : '#74925f',
      pot,
    );
  }
};

/** A picture and a shelf with books, on the wall between the windows. */
const onTheWall = ({ put }: Heap) => {
  put(brick([4.4, 0.18, 1.1], [-3.3, 10.4, WALL + 0.55], 0.04), WOOD);
  const colours = [
    CLAY,
    DEEP_TEAL,
    OCHRE,
    '#d9a7a0',
    '#839a63',
    TRIM,
    DEEP_TEAL,
    CLAY,
    OCHRE,
  ] as const;
  colours.forEach((colour, i) =>
    put(
      brick(
        [0.26, 1.15 + ((i * 5) % 4) * 0.13, 0.8],
        [-5 + i * 0.3, 10.58, WALL + 0.55],
        0.03,
      ),
      colour,
    ),
  );
  put(spun([[0, 0], [0.3, 0], [0.42, 0.5], [0.2, 0.95], [0.24, 1.1], [0, 1.1]]), TRIM, [-1.8, 10.58, WALL + 0.55]); // prettier-ignore
};

/** A living room at home: an armchair and a low table, and a desk at the window. */
export const room = (lamp: (t: number) => number) =>
  model([1, 1, 1], (shop, group) => {
    const pile = heap(shop, group, 0.8);
    shell(pile);
    armchair(pile);
    lowTable(pile);
    floorLamp(pile);
    desk(pile);
    onTheWall(pile);
    pile.done();
    group.add(
      shop.solid(
        spun([[1.55, 0], [1.58, 0.05], [1.05, 2.1], [1, 2.1], [1.5, 0.03]]).translate(LAMP.x, LAMP.y - 1, LAMP.z),
        { colour: '#f0cf98', rough: 0.9, glow: (t) => 0.75 * lamp(t) },
      ),
    ); // prettier-ignore
    return undefined;
  });
