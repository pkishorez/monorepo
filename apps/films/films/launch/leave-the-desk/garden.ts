import * as THREE from 'three';
import { chances } from '../kit.ts';
import { type Heap, HOME, land, METRES } from './land.ts';
import { band, brick, lump, way } from './shapes.ts';
import { tree } from './town.ts';

const TRIM = '#f7eeda';

/**
 * The garden on the hill: a fence, a path, bushes and a few trees. In metres
 * from the middle of the house, whose front wall is `front` before it.
 */
export const garden = (pile: Heap, front: number) => {
  const { put } = pile;
  const at = (x: number, z: number) =>
    (land(HOME.x + x / METRES, HOME.z + z / METRES) - HOME.y) * METRES;
  const chance = chances(11);
  const path = way([[1.45, 0, 2.9], [1.7, 0, 6], [4.4, 0, 10], [9, 0, 14], [11, 0, 20], [9, 0, 26]], 0.8); // prettier-ignore
  const over = path.points.map(({ x, z }) => new THREE.Vector3(x, at(x, z), z));
  put(band(over, 0.75, { thick: 0.8, lift: 0.16 }), '#d8cbb4');
  // A white fence, open where the path goes through.
  for (const line of [
    way(
      [
        [0, 0, 8.2],
        [-5, 0, 8.4],
        [-8.6, 0, 6.4],
        [-9.6, 0, 1],
        [-8.4, 0, -4],
      ],
      0.5,
    ),
    way(
      [
        [4.6, 0, 8],
        [7.4, 0, 6.6],
        [9.4, 0, 2],
        [8.8, 0, -3],
      ],
      0.5,
    ),
  ]) /* prettier-ignore */ {
    const rails = line.points.map(
      ({ x, z }) => new THREE.Vector3(x, at(x, z), z),
    );
    for (const lift of [0.42, 0.78])
      put(band(rails, 0.03, { thick: 0.1, lift, edge: 0.01 }), TRIM);
    for (let s = 0; s <= line.long; s += 0.5) {
      const { x, z, turn } = line.at(s);
      put(
        brick([0.13, 1.05, 0.06], [0, -0.1, 0], 0.02),
        TRIM,
        [x, at(x, z), z],
        turn,
      );
    }
  }
  // Trees of a garden, five to nine metres high.
  for (const [x, z, tall] of [
    [-10.5, -3.5, 9],
    [-12.5, 0.5, 7],
    [8.6, -6.6, 9.5],
    [12, 3, 6],
    [-7, 5.6, 4.2],
  ] as const)
    // prettier-ignore
    tree(pile, [x, at(x, z), z], tall, () => 0.25 + chance() * 0.5);
  for (const [x, r] of [
    [-4.2, 0.5],
    [-2.1, 0.42],
    [0.2, 0.45],
    [2.5, 0.4],
    [4.3, 0.5],
  ] as const) {
    put(lump(r, [x, 0.2, front + 0.45], 0.9, 14), '#6f8a5e');
    put(lump(r * 0.7, [x + 0.45, 0.12, front + 0.6], 0.9, 12), '#839a63');
  }
};
