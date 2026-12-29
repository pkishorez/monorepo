import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chances, heap, model, smooth } from '../kit.ts';
import { brick, gable, lump, mound, roof } from '../leave-the-desk/shapes.ts';
import { tree } from '../leave-the-desk/town.ts';

type Heap = ReturnType<typeof heap>;
type Hex = `#${string}`;
const WALLS: readonly Hex[] = [
  '#ecd9b8',
  '#d89b7c',
  '#e0b566',
  '#a9b594',
  '#f0e4cc',
  '#7fa09b',
  '#c97b58',
];
const ROOFS: readonly Hex[] = [
  '#a9553a',
  '#b8694a',
  '#8a4a38',
  '#a9553a',
  '#5b6f6d',
];

/** The land behind the house: a valley with the town in it, between two hills. */
const land = (x: number, z: number) => {
  const away = smooth((-z - 14) / 50);
  return (
    -0.4 + 4.6 * away + 0.35 * Math.sin(x * 0.12 + 1) * away +
    15 * mound(x + 52, z + 78, 48, 34) + 20 * mound(x - 58, z + 84, 50, 36) +
    12 * mound(x - 4, z + 122, 60, 30) + 7 * mound(x - 36, z + 40, 20, 18) + 5 * mound(x + 36, z + 42, 18, 16)
  ); // prettier-ignore
};

/** A house of the town, with boards on its roof and light in some windows. */
const house = (
  { put }: Heap, lit: THREE.BufferGeometry[],
  [x, z]: readonly [number, number], [w, h, d]: readonly [number, number, number], turn: number, chance: () => number,
) => {
  const at = [x, land(x, z), z] as const;
  const [wall, top] = [WALLS[Math.floor(chance() * WALLS.length)]!, ROOFS[Math.floor(chance() * ROOFS.length)]!];
  const add = (shape: THREE.BufferGeometry, colour: Hex) => put(shape, colour, at, turn);
  add(brick([w, h + 1.5, d], [0, -1.5, 0], 0.06), wall);
  // Some show their gable, others their roof.
  const side = chance() > 0.5;
  const [ridge, span, about] = side ? [d, w, Math.PI / 2] : [w, d, 0];
  const high = span * 0.5;
  add(gable(span, high, ridge - 0.02).rotateY(about).translate(0, h - 0.01, 0), wall);
  for (const slope of roof([ridge + 0.5, high, span + 0.45], 0.2, h)) add(slope.rotateY(about), top);
  add(brick([0.5, 1.5, 0.5], [w * 0.24, h + high * 0.4, -d * 0.1], 0.04), '#c58f6f');
  const floors = Math.max(1, Math.round(h / 2.1));
  const across = Math.max(2, Math.round(w / 1.6));
  for (let floor = 0; floor < floors; floor += 1)
    for (let i = 0; i < across; i += 1) {
      const [px, py] = [(i - (across - 1) / 2) * (w / across), 0.75 + floor * 2];
      if (floor === 0 && i === 0) {
        add(brick([0.9, 1.6, 0.14], [px, 0, d / 2], 0.03), '#2f6361');
        continue;
      }
      add(brick([0.84, 1.14, 0.12], [px, py - 0.07, d / 2], 0.03), '#f3e8d3');
      add(brick([0.64, 0.94, 0.12], [px, py + 0.03, d / 2 + 0.03], 0.02), '#56605c');
      if (chance() < 0.7)
        lit.push(new THREE.PlaneGeometry(0.62, 0.92).translate(px, py + 0.5, d / 2 + 0.11).rotateY(turn).translate(...at));
    }
}; // prettier-ignore

/** The church in the middle of the town. */
const church = ({ put }: Heap, x: number, z: number) => {
  const at = [x, land(x, z), z] as const;
  put(brick([3, 12, 3], [0, -1, 0], 0.08), '#f0e4cc', at);
  put(brick([3.4, 0.3, 3.4], [0, 11, 0], 0.06), '#d8cbb4', at);
  put(
    new THREE.ConeGeometry(2.45, 5.4, 4)
      .rotateY(Math.PI / 4)
      .translate(0, 14, 0),
    '#5b6f6d',
    at,
  );
  put(lump(0.24, [0, 16.8, 0]), '#e0b566', at);
  put(
    new THREE.CylinderGeometry(0.8, 0.8, 0.1, 28)
      .rotateX(Math.PI / 2)
      .translate(0, 9, 1.52),
    '#fbf3e2',
    at,
  );
  put(brick([0.09, 0.6, 0.05], [0, 9, 1.58], 0.01), '#4a413a', at);
  put(brick([0.42, 0.09, 0.05], [0.18, 8.96, 1.58], 0.01), '#4a413a', at);
};

/** The quiet town outside the window. */
export const town = (dark: (t: number) => number) =>
  model([1, 1, 1], (shop, group) => {
    const pile = heap(shop, group, 0.9);
    const chance = chances(4);
    const ground = new THREE.PlaneGeometry(260, 130, 130, 65)
      .rotateX(-Math.PI / 2)
      .translate(0, 0, -78);
    const spots = ground.getAttribute('position');
    for (let i = 0; i < spots.count; i += 1)
      spots.setY(i, land(spots.getX(i), spots.getZ(i)));
    ground.computeVertexNormals();
    pile.put(ground, '#8f9f74');

    const lit: THREE.BufferGeometry[] = [];
    church(pile, 19, -62);
    // Rows of houses, one behind the other, with room for a tree between them.
    for (const [row, z] of [-34, -46, -57, -69].entries())
      for (let x = -52 + row * 2; x < 60; x += 7.4 + chance() * 3.2) {
        if (Math.hypot(x - 19, z + 62) < 6.5) continue;
        const size = [
          4.2 + chance() * 1.8,
          3 + Math.floor(chance() * 2.4) * 1.9,
          4,
        ] as const;
        house(
          pile,
          lit,
          [x, z + chance() * 3],
          size,
          (chance() - 0.5) * 0.5,
          chance,
        );
        if (chance() < 0.75)
          tree(
            pile,
            [x + 4.6, land(x + 4.6, z + 2.5), z + 2.5],
            3.6 + chance() * 1.8,
            chance,
          );
      }
    for (let i = 0; i < 130; i += 1) {
      const [x, z] = [
        (i % 2 ? 1 : -1) * (26 + chance() * 66),
        -74 - chance() * 34,
      ];
      tree(pile, [x, land(x, z), z], 4 + chance() * 2.4, chance);
    }
    for (const x of [-24, 1.5, 26])
      tree(pile, [x, land(x, -23), -23], 6, chance);
    pile.done();

    const blank = new THREE.DataTexture(
      new Uint8Array([255, 255, 255, 255]),
      1,
      1,
    );
    blank.needsUpdate = true;
    const light = shop.print(
      mergeGeometries(lit),
      { as: 'ink', map: blank },
      '#ffcf86',
    );
    group.add(light);
    return (t) => {
      light.visible = dark(t) > 0.004;
      shop.fade(light, dark(t));
    };
  });
