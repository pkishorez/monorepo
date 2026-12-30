import * as THREE from 'three';
import {
  mergeGeometries,
  mergeVertices,
} from 'three/addons/utils/BufferGeometryUtils.js';

export const flat = (shapes: readonly THREE.BufferGeometry[]) =>
  mergeVertices(
    mergeGeometries(
      shapes.map((shape) => {
        const own = shape.index ? shape.toNonIndexed() : shape;
        return own.deleteAttribute('uv');
      }),
    ),
  );

export const lump = (x: number, y: number, z: number, r: number, fine = 2) =>
  new THREE.SphereGeometry(r, 7 * fine, 5 * fine).translate(x, y, z);

export const cloud = (fine = 3) =>
  flat([
    lump(0, 0, 0, 1.5, fine),
    lump(1.5, -0.25, 0.2, 1.1, fine),
    lump(-1.6, -0.3, 0, 1.2, fine),
    lump(2.6, -0.55, 0, 0.7, fine),
    lump(-2.7, -0.6, 0.1, 0.75, fine),
    lump(0.6, -0.4, 0.8, 1, fine),
  ]).scale(1, 0.72, 1);

export const dice = (seed: number) => {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let b = Math.imul(a ^ (a >>> 15), 1 | a);
    b = (b + Math.imul(b ^ (b >>> 7), 61 | b)) ^ b;
    return ((b ^ (b >>> 14)) >>> 0) / 4294967296;
  };
};
