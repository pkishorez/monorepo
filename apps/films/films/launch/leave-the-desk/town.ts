import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chances, heap, model, smooth } from '../kit.ts';
import {
  buildLand,
  FIELDS,
  type Heap,
  HOME,
  land,
  RAILS,
  shore,
  streetWays,
  TUNNEL,
} from './land.ts';
import { buildRailway, lightPane } from './railway.ts';
import { brick, gable, lump, post, roof } from './shapes.ts';

type Hex = `#${string}`;

const WALLS: readonly Hex[] = [
  '#ecd9b8', '#d89b7c', '#e0b566', '#a9b594', '#d9a7a0', '#f0e4cc', '#7fa09b', '#c97b58',
]; // prettier-ignore
const ROOFS: readonly Hex[] = [
  '#a9553a',
  '#8a4a38',
  '#5b6f6d',
  '#b8694a',
  '#6f5a4c',
];

const GROUPS = 6;

/** Lit windows, in groups that go on one after another. */
const windows = () => {
  const groups: THREE.BufferGeometry[][] = Array.from(
    { length: GROUPS },
    () => [],
  );
  return {
    groups,
    add: (i: number, shape: THREE.BufferGeometry) =>
      groups[i % GROUPS]!.push(shape),
  };
};
type Windows = ReturnType<typeof windows>;

interface House {
  readonly at: readonly [number, number, number];
  readonly turn: number;
  readonly size: readonly [number, number, number];
}

const house = (
  { put }: Heap,
  lit: Windows,
  { at, turn, size }: House,
  chance: () => number,
) => {
  const [w, h, d] = size;
  const wall = WALLS[Math.floor(chance() * WALLS.length)]!;
  const top = ROOFS[Math.floor(chance() * ROOFS.length)]!;
  const add = (shape: THREE.BufferGeometry, colour: Hex) =>
    put(shape, colour, at, turn);
  const high = d * (0.42 + chance() * 0.16);
  add(brick([w + 0.08, 0.5, d + 0.08], [0, -0.42, 0], 0.02), '#cbb999');
  add(brick([w, h, d], [0, 0, 0], 0.02), wall);
  // Some show their gable to the street, others their roof.
  const side = chance() > 0.55;
  const [ridge, span] = side ? [d, w] : [w, d];
  const about = side ? Math.PI / 2 : 0;
  add(
    gable(span, high, ridge - 0.01)
      .rotateY(about)
      .translate(0, h - 0.005, 0),
    wall,
  );
  for (const slope of roof([ridge + 0.16, high, span + 0.12], 0.075, h - 0.01))
    add(slope.rotateY(about), top);
  if (chance() > 0.3)
    add(
      brick([0.15, 0.42, 0.15], [w * 0.24, h + high * 0.5, -d * 0.12], 0.02),
      '#c58f6f',
    );

  const floors = Math.max(1, Math.round(h / 0.72));
  const across = Math.max(2, Math.round(w / 0.52));
  const pane = (x: number, y: number, z: number, spin: number) => {
    const wide = 0.2;
    const frame = brick([wide + 0.07, 0.34, 0.03], [0, -0.17, 0], 0.01);
    const glass = brick([wide, 0.27, 0.03], [0, -0.135, 0.008], 0.005);
    const light = new THREE.PlaneGeometry(wide - 0.01, 0.26).translate(
      0,
      0,
      0.026,
    );
    add(frame.rotateY(spin).translate(x, y, z), '#f3e8d3');
    add(glass.rotateY(spin).translate(x, y, z), '#56605c');
    if (chance() < 0.62)
      lit.add(
        Math.floor(chance() * GROUPS),
        light
          .rotateY(spin)
          .translate(x, y, z)
          .rotateY(turn)
          .translate(...at),
      );
  };
  // One under the roof on both ends, which shows over the roofs in front.
  for (const end of [-1, 1]) {
    const out = end * (ridge / 2 + 0.006);
    const spin = side ? (end < 0 ? Math.PI : 0) : (end * Math.PI) / 2;
    pane(side ? 0 : out, h + high * 0.36, side ? out : 0, spin);
  }
  const door = Math.floor(chance() * across);
  for (let floor = 0; floor < floors; floor += 1) {
    const y = 0.42 + floor * 0.68;
    for (let i = 0; i < across; i += 1) {
      const x = (i - (across - 1) / 2) * (w / across);
      for (const back of [false, true]) {
        const z = (d / 2 + 0.008) * (back ? -1 : 1);
        if (floor === 0 && i === door && !back)
          add(brick([0.24, 0.48, 0.05], [x, 0.02, z], 0.01), top);
        else pane(x, y, z, back ? Math.PI : 0);
      }
    }
    for (const end of [-1, 1])
      pane((end * (w + 0.016)) / 2, y, 0, (end * Math.PI) / 2);
  }
};

/** The church is drawn 22 metres high, and stands 28 metres high. */
const TOWER = 1.27;

const church = (
  { put }: Heap,
  lit: Windows,
  [x, z]: readonly [number, number],
  turn: number,
) => {
  const at = [x, land(x, z), z] as const;
  const add = (shape: THREE.BufferGeometry, colour: Hex) =>
    put(shape.scale(TOWER, TOWER, TOWER), colour, at, turn);
  add(brick([1.25, 4, 1.25], [0, -0.4, 0], 0.03), '#f0e4cc');
  add(brick([1.42, 0.12, 1.42], [0, 3.5, 0], 0.03), '#d8cbb4');
  add(
    new THREE.ConeGeometry(1.02, 1.9, 4)
      .rotateY(Math.PI / 4)
      .translate(0, 4.55, 0),
    '#5b6f6d',
  );
  add(lump(0.09, [0, 5.55, 0]), '#e0b566');
  add(brick([2.6, 1.7, 1.7], [1.85, -0.2, 0], 0.03), '#f0e4cc');
  add(gable(1.7, 0.95, 2.58).translate(1.85, 1.48, 0), '#f0e4cc');
  for (const slope of roof([2.7, 0.95, 1.84], 0.09, 1.48))
    add(slope.translate(1.9, 0, 0), '#5b6f6d');
  for (const spin of [0, 1, 2, 3]) {
    const face = (shape: THREE.BufferGeometry) =>
      shape.rotateY((spin * Math.PI) / 2);
    add(
      face(
        new THREE.CylinderGeometry(0.3, 0.3, 0.04, 24)
          .rotateX(Math.PI / 2)
          .translate(0, 2.95, 0.63),
      ),
      '#fbf3e2',
    );
    add(face(brick([0.03, 0.22, 0.02], [0, 2.95, 0.655], 0.005)), '#4a413a');
    add(face(brick([0.16, 0.03, 0.02], [0.07, 2.94, 0.655], 0.005)), '#4a413a');
    add(face(brick([0.24, 0.6, 0.04], [0, 1.7, 0.62], 0.02)), '#56605c');
    lit.add(
      2,
      face(new THREE.PlaneGeometry(0.22, 0.56).translate(0, 2, 0.645))
        .scale(TOWER, TOWER, TOWER)
        .rotateY(turn)
        .translate(...at),
    );
  }
};

const LEAVES: readonly Hex[] = [
  '#6f8a5e',
  '#839a63',
  '#5d7a5b',
  '#a3a35c',
  '#6f8a5e',
  '#c9995a',
];

/** A tree with several soft crowns, or a slim dark one. */
export const tree = (
  { put }: Heap,
  [x, y, z]: readonly [number, number, number],
  tall: number,
  chance: () => number,
) => {
  const at = [x, y - 0.05, z] as const;
  const kind = chance();
  put(
    post(tall * 0.055, tall * 0.035, tall * 0.5, [0, 0, 0], 8),
    '#7a5a44',
    at,
  );
  if (kind < 0.2) {
    for (const [up, r] of [
      [0.42, 0.24],
      [0.66, 0.19],
      [0.88, 0.12],
    ] as const)
      put(lump(tall * r, [0, tall * up, 0], 1.35, 12), '#4f6f57', at);
    return;
  }
  const colour = LEAVES[Math.floor(chance() * LEAVES.length)]!;
  const spin = chance() * 6;
  put(lump(tall * 0.3, [0, tall * 0.68, 0], 0.95, 14), colour, at);
  for (let i = 0; i < 4; i += 1) {
    const a = spin + i * 1.7;
    const r = tall * (0.17 + chance() * 0.06);
    put(
      lump(
        r,
        [
          Math.cos(a) * tall * 0.2,
          tall * (0.52 + chance() * 0.22),
          Math.sin(a) * tall * 0.2,
        ],
        0.92,
        12,
      ),
      colour,
      at,
    );
  }
};

/** Everything outside that stands still: land, railway, town and trees. */
export const country = (dark: (t: number) => number) =>
  model([1, 1, 1], (shop, group) => {
    const pile = heap(shop, group, 0.85);
    const lit = windows();
    const chance = chances(5);
    buildLand(pile);
    buildRailway(pile);

    const taken: { x: number; z: number; r: number }[] = [
      { x: 5, z: -10.4, r: 3 },
    ];
    church(pile, lit, [4.4, -10.8], 0.15);
    const free = (x: number, z: number, r: number) =>
      // Nothing hides the mouth of the tunnel.
      Math.hypot(x - 8, z + 0.6) > 3 &&
      shore(x, z) > r * 0.75 + 0.3 &&
      RAILS.near(x, z).off > r + 0.9 &&
      Math.hypot((x - HOME.x) / 1.2, z - HOME.z) > 3.4 + r &&
      // Nor the view from the desk, nor the way out of the house.
      !(Math.abs(x - HOME.x) < 2.6 && z < HOME.z && z > -3) &&
      !(z > HOME.z && Math.abs(x - HOME.x - (z - HOME.z) * 0.28) < 2.5) &&
      taken.every(
        (other) => Math.hypot(other.x - x, other.z - z) > (other.r + r) * 0.92,
      ) &&
      FIELDS.every(
        ([fx, fz, w, d]) =>
          Math.hypot((x - fx) / (w + r), (z - fz) / (d + r)) > 1.05,
      );

    for (const { half, line } of streetWays)
      for (let s = 0.9; s < line.long - 0.4; s += 0.5)
        for (const side of [-1, 1]) {
          const { x, z, turn } = line.at(s);
          if (z > 1) continue;
          // Six to eight metres wide, two or three floors under the roof.
          const size = [
            1.5 + chance() * 0.5,
            1.42 + Math.floor(chance() * 1.7) * 0.68,
            1.5 + chance() * 0.3,
          ] as const;
          const off = side * (half + 0.3 + size[2] / 2);
          const [hx, hz] = [x + Math.sin(turn) * off, z + Math.cos(turn) * off];
          const r = Math.max(size[0], size[2]) * 0.56;
          const clear = streetWays.every(
            ({ half: wide, line: other }) =>
              other.near(hx, hz).off > wide + size[2] / 2 + 0.1,
          );
          if (!clear || !free(hx, hz, r)) continue;
          taken.push({ x: hx, z: hz, r });
          house(
            pile,
            lit,
            {
              at: [hx, land(hx, hz), hz],
              turn: turn + (side > 0 ? Math.PI : 0),
              size,
            },
            chance,
          );
        }

    const plant = (x: number, z: number, tall: number) => {
      const r = tall * 0.3;
      // Nothing stands between the eye and the train on its way to the tunnel.
      const rail = RAILS.near(x, z);
      const ahead = TUNNEL.goesIn - rail.s;
      if (rail.off < 5 && ahead > -1 && ahead < 10 && z > RAILS.at(rail.s).z)
        return;
      if (
        !free(x, z, r) ||
        streetWays.some(({ half, line }) => line.near(x, z).off < half + r)
      )
        return;
      taken.push({ x, z, r: r * 0.8 });
      tree(pile, [x, land(x, z), z], tall, chance);
    };
    // Between the houses, then woods on the hills, then along the water.
    for (let i = 0; i < 240; i += 1)
      plant(-29 + chance() * 42, -26 + chance() * 32, 1.4 + chance() * 0.9);
    for (const [cx, cz, wide, count] of [
      [15, -5, 9, 140],
      [23, -2, 6, 26],
      [-27, -23, 9, 45],
      [23, -28, 10, 45],
      [-31, 3, 8, 30],
      [-20, 9, 4, 7],
      [-12, -42, 14, 45],
    ] as const)
      // prettier-ignore
      for (let i = 0; i < count; i += 1) {
        const [a, r] = [chance() * 6.283, Math.sqrt(chance()) * wide];
        plant(cx + Math.cos(a) * r, cz + Math.sin(a) * r, 1.6 + chance() * 1.3);
      }
    pile.done();

    const shows = lit.groups.map((shapes, i) => {
      const one = mergeGeometries(shapes);
      const { pane, show } = lightPane(
        shop,
        one,
        i % 3 ? '#ffcf86' : '#ffe0a8',
        (t) => smooth((dark(t) - i * 0.13) / 0.22),
      );
      group.add(pane);
      return show;
    });
    return (t) => {
      for (const show of shows) show(t);
    };
  });
